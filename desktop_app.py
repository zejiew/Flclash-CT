import ctypes
import hashlib
import json
import mimetypes
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import winreg
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import psutil
import webview
from webview.dom import DOMEventHandler

try:
    import pythoncom
    import win32com.client
    HAS_WIN32COM = True
except Exception:
    HAS_WIN32COM = False

try:
    import win32api
    import win32clipboard
    import win32con
    import win32gui
    HAS_WIN32GUI = True
except Exception:
    HAS_WIN32GUI = False

# High DPI awareness on Windows
try:
    ctypes.windll.shcore.SetProcessDpiAwareness(2)
except Exception:
    try:
        ctypes.windll.user32.SetProcessDPIAware()
    except Exception:
        pass


def get_resource_dir() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent


RESOURCE_DIR = get_resource_dir()
PUBLIC_DIR = RESOURCE_DIR / "public"
ICON_PATH = RESOURCE_DIR / "assets" / "app.ico"

APP_DATA_DIR = Path(os.environ.get("APPDATA") or Path.home()) / "FLClashRuleEditor"
APP_DATA_DIR.mkdir(parents=True, exist_ok=True)
STORE_FILE = APP_DATA_DIR / "rules_store.json"
BACKUPS_DIR = APP_DATA_DIR / "backups"
BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
BACKUPS_INDEX_FILE = BACKUPS_DIR / "index.json"

WINDOW_TITLE = "FL Clash 网络规则快速编辑器"
WINDOW_REF = None
TRAY_MANAGER = None
QUITTING = False
WINDOW_HIDDEN = False
APP_SETTINGS = {
    "minimizeToTray": True,
    "hotkeyEnabled": True,
}


def default_profile(pid="default", name="默认方案"):
    return {
        "id": pid,
        "name": name,
        "rules": [
            {
                "id": "init-1",
                "type": "IP-CIDR",
                "value": "192.168.0.0/16",
                "policy": "DIRECT",
                "noResolve": True,
                "enabled": True,
                "note": "局域网地址直连",
                "group": "局域网直连",
            },
            {
                "id": "init-2",
                "type": "IP-CIDR",
                "value": "10.0.0.0/8",
                "policy": "DIRECT",
                "noResolve": True,
                "enabled": True,
                "note": "内网地址直连",
                "group": "局域网直连",
            },
            {
                "id": "init-3",
                "type": "DOMAIN-SUFFIX",
                "value": "local",
                "policy": "DIRECT",
                "noResolve": False,
                "enabled": True,
                "note": "本地域名直连",
                "group": "局域网直连",
            },
        ],
        "proxyPolicies": ["DIRECT", "PROXY", "REJECT"],
        "scriptMode": "unshift",
        "loadedFilePath": "",
        "advancedOverrides": {
            "syncDirectDomainsToFakeIp": False,
            "customFakeIpFilters": ["+.lan", "+.local"],
            "syncDirectIpsToTunExclude": False,
            "customTunExcludeAddresses": [],
            "snifferSkipDomains": [],
        },
        "ruleProviders": [],
    }


def default_store():
    p = default_profile("default", "默认方案")
    return {
        "version": 2,
        "activeProfileId": "default",
        "profiles": [p],
        "clashConfig": {
            "url": "http://127.0.0.1:9090",
            "secret": "",
        },
        "settings": dict(APP_SETTINGS),
    }


def migrate_store(raw: dict) -> dict:
    if not isinstance(raw, dict):
        return default_store()
    if raw.get("version") == 2 and isinstance(raw.get("profiles"), list) and raw["profiles"]:
        raw.setdefault("clashConfig", {"url": "http://127.0.0.1:9090", "secret": ""})
        raw.setdefault("settings", dict(APP_SETTINGS))
        APP_SETTINGS.update(raw.get("settings") or {})
        return raw
    # Migrate v1 store
    base = default_store()
    prof = base["profiles"][0]
    if isinstance(raw.get("rules"), list):
        prof["rules"] = [
            {**r, "group": r.get("group") or "默认分组"}
            for r in raw["rules"]
            if isinstance(r, dict)
        ]
    if isinstance(raw.get("proxyPolicies"), list):
        prof["proxyPolicies"] = raw["proxyPolicies"]
    if raw.get("scriptMode") in ("unshift", "push"):
        prof["scriptMode"] = raw["scriptMode"]
    if isinstance(raw.get("loadedFilePath"), str):
        prof["loadedFilePath"] = raw["loadedFilePath"]
    return base


def load_store() -> dict:
    if STORE_FILE.exists():
        try:
            raw = json.loads(STORE_FILE.read_text(encoding="utf-8"))
            return migrate_store(raw)
        except Exception:
            pass
    return default_store()


def save_store(data: dict) -> None:
    if isinstance(data, dict) and isinstance(data.get("settings"), dict):
        APP_SETTINGS.update(data["settings"])
    STORE_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


# ---------------- YAML Parsing & Updating ----------------

def find_inline_comment_index(s: str) -> int:
    in_single = False
    in_double = False
    for i, ch in enumerate(s):
        if ch == "'" and not in_double:
            in_single = not in_single
        elif ch == '"' and not in_single:
            in_double = not in_double
        elif ch == "#" and not in_single and not in_double and (i == 0 or s[i - 1].isspace()):
            return i
    return -1


def parse_rule_line(raw: str, note: str = ""):
    if not raw:
        return None
    parts = [p.strip() for p in raw.split(",")]
    if len(parts) < 2:
        return None
    rtype = parts[0].upper()
    rid = f"imp-{int(time.time() * 1000)}-{abs(hash(raw)) % 100000}"
    if rtype == "MATCH":
        return {
            "id": rid,
            "type": "MATCH",
            "value": "",
            "policy": parts[1] or "PROXY",
            "noResolve": False,
            "enabled": True,
            "note": note,
            "group": "导入规则",
        }
    value = parts[1] if len(parts) > 1 else ""
    policy = parts[2] if len(parts) > 2 else "DIRECT"
    extras = [e.lower() for e in parts[3:]]
    return {
        "id": rid,
        "type": rtype,
        "value": value,
        "policy": policy,
        "noResolve": "no-resolve" in extras,
        "enabled": True,
        "note": note,
        "group": "导入规则",
    }


def parse_clash_yaml(yaml_text: str) -> dict:
    lines = yaml_text.replace("\r\n", "\n").split("\n")
    rules = []
    proxy_groups = ["DIRECT", "PROXY", "REJECT"]
    seen_groups = set(proxy_groups)
    controller = ""
    secret = ""

    section = None
    in_proxy_groups = False

    for line in lines:
        trimmed = line.strip()
        if re.match(r"^[a-zA-Z0-9_-]+\s*:", line):
            key, val = line.split(":", 1)
            key = key.strip()
            val = val.strip().strip("'\"")
            section = key
            in_proxy_groups = key == "proxy-groups"
            if key == "external-controller" and val:
                controller = val
            elif key == "secret" and val:
                secret = val
            continue

        if in_proxy_groups:
            m = re.match(r"^\s*-\s*name\s*:\s*(.+)$", line) or re.match(r"^\s+name\s*:\s*(.+)$", line)
            if m:
                name = m.group(1).strip().strip("'\"").strip()
                if name and name not in seen_groups:
                    seen_groups.add(name)
                    proxy_groups.append(name)

        if section == "rules":
            if not trimmed or trimmed.startswith("#"):
                continue
            m = re.match(r"^\s*-\s+(.+)$", line)
            if m:
                raw_rule = m.group(1).strip()
                note = ""
                cidx = find_inline_comment_index(raw_rule)
                if cidx != -1:
                    note = raw_rule[cidx + 1 :].strip()
                    raw_rule = raw_rule[:cidx].strip()
                raw_rule = raw_rule.strip("'\"").strip()
                parsed = parse_rule_line(raw_rule, note)
                if parsed:
                    rules.append(parsed)
                    pol = parsed.get("policy")
                    if pol and pol not in seen_groups:
                        seen_groups.add(pol)
                        proxy_groups.append(pol)

    return {
        "rules": rules,
        "proxyGroups": proxy_groups,
        "controller": controller,
        "secret": secret,
    }


def format_rule_string(rule: dict) -> str:
    rtype = rule.get("type", "DOMAIN-SUFFIX")
    policy = rule.get("policy", "DIRECT")
    if rtype == "MATCH":
        return f"MATCH,{policy}"
    line = f"{rtype},{rule.get('value', '')},{policy}"
    if rule.get("noResolve") and rtype in ("IP-CIDR", "IP-CIDR6", "GEOIP", "RULE-SET"):
        if rtype != "RULE-SET":
            line += ",no-resolve"
    return line


def update_yaml_rules_section(yaml_text: str, rules: list, mode: str = "replace") -> str:
    eol = "\r\n" if "\r\n" in yaml_text else "\n"
    lines = yaml_text.replace("\r\n", "\n").split("\n")
    active = [r for r in rules if r.get("enabled", True) is not False]

    formatted = []
    for r in active:
        s = format_rule_string(r)
        if any(ch in s for ch in (":", "#", "\\")):
            safe_s = "'" + s.replace("'", "''") + "'"
        else:
            safe_s = s
        note = (r.get("note") or "").strip()
        formatted.append(f"  - {safe_s} # {note}" if note else f"  - {safe_s}")

    rules_start = -1
    rules_end = len(lines)
    for i, line in enumerate(lines):
        if re.match(r"^rules\s*:", line):
            rules_start = i
            for j in range(i + 1, len(lines)):
                if re.match(r"^[a-zA-Z0-9_-]+\s*:", lines[j]):
                    rules_end = j
                    break
            break

    if rules_start == -1:
        return f"{yaml_text.rstrip()}{eol}{eol}rules:{eol}{eol.join(formatted)}{eol}"

    before = lines[: rules_start + 1]
    after = lines[rules_end:]
    if mode == "prepend":
        existing = lines[rules_start + 1 : rules_end]
        return eol.join(before + formatted + existing + after)
    return eol.join(before + formatted + after)


# ---------------- Backup Snapshots ----------------

def load_backups_index() -> list:
    if BACKUPS_INDEX_FILE.exists():
        try:
            data = json.loads(BACKUPS_INDEX_FILE.read_text(encoding="utf-8"))
            if isinstance(data, list):
                return data
        except Exception:
            pass
    return []


def save_backups_index(entries: list) -> None:
    BACKUPS_INDEX_FILE.write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding="utf-8")


def create_yaml_backup(original_path: str, content: str, reason: str = "save") -> dict:
    # Keep a .bak next to the YAML file as well
    bak_beside = f"{original_path}.bak"
    try:
        Path(bak_beside).write_text(content, encoding="utf-8")
    except Exception:
        pass

    ts = datetime.now()
    bid = f"bk-{ts.strftime('%Y%m%d-%H%M%S')}-{hashlib.md5(original_path.encode('utf-8')).hexdigest()[:6]}"
    snap_file = BACKUPS_DIR / f"{bid}.yaml"
    snap_file.write_text(content, encoding="utf-8")

    parsed = parse_clash_yaml(content)
    entry = {
        "id": bid,
        "originalPath": original_path,
        "fileName": os.path.basename(original_path),
        "backupPath": str(snap_file),
        "besidePath": bak_beside,
        "timestamp": ts.strftime("%Y-%m-%d %H:%M:%S"),
        "reason": reason,
        "ruleCount": len(parsed["rules"]),
        "size": len(content.encode("utf-8")),
    }
    entries = load_backups_index()
    entries.insert(0, entry)
    # Cap history to 50 snapshots
    for old in entries[50:]:
        try:
            Path(old["backupPath"]).unlink(missing_ok=True)
        except Exception:
            pass
    save_backups_index(entries[:50])
    return entry


# ---------------- FL Clash Profiles & Controller API ----------------

def detect_flclash_profiles() -> list:
    candidates = []
    app_data = Path(os.environ.get("APPDATA") or (Path.home() / "AppData" / "Roaming"))
    local_app_data = Path(os.environ.get("LOCALAPPDATA") or (Path.home() / "AppData" / "Local"))

    dirs = [
        app_data / "com.follow.clash" / "profiles",
        app_data / "FlClash" / "profiles",
        local_app_data / "com.follow.clash" / "profiles",
        Path.home() / ".config" / "clash" / "profiles",
        Path.home() / ".config" / "mihomo",
    ]

    for d in dirs:
        if d.is_dir():
            try:
                for p in d.iterdir():
                    if p.is_file() and p.suffix.lower() in (".yaml", ".yml"):
                        st = p.stat()
                        candidates.append(
                            {
                                "name": p.name,
                                "path": str(p),
                                "dir": str(d),
                                "size": st.st_size,
                                "mtime": datetime.fromtimestamp(st.st_mtime, tz=timezone.utc).isoformat(),
                            }
                        )
            except Exception:
                pass

    candidates.sort(key=lambda x: x["mtime"], reverse=True)
    return candidates


def normalize_controller_url(url: str) -> str:
    u = (url or "").strip().rstrip("/")
    if not u:
        return "http://127.0.0.1:9090"
    if u.startswith(":"):
        u = f"http://127.0.0.1{u}"
    elif not u.startswith("http://") and not u.startswith("https://"):
        u = f"http://{u}"
    u = u.replace("http://0.0.0.0:", "http://127.0.0.1:")
    return u


def clash_api_request(base_url: str, endpoint: str, secret: str = "", method: str = "GET", payload=None, timeout: float = 3.0):
    url = normalize_controller_url(base_url) + endpoint
    headers = {"Accept": "application/json"}
    if secret:
        headers["Authorization"] = f"Bearer {secret}"
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    # Bypass system proxy when connecting to local controller
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        if not raw.strip():
            return {"status": resp.status}
        try:
            return json.loads(raw)
        except Exception:
            return {"status": resp.status, "raw": raw}


def auto_detect_clash_controller(loaded_file_path: str = "") -> dict:
    tried = []
    candidates = []

    if loaded_file_path and os.path.isfile(loaded_file_path):
        try:
            parsed = parse_clash_yaml(Path(loaded_file_path).read_text(encoding="utf-8", errors="replace"))
            if parsed.get("controller"):
                candidates.append((normalize_controller_url(parsed["controller"]), parsed.get("secret", "")))
        except Exception:
            pass

    for port in (9090, 9097, 9091, 19090, 36789):
        u = f"http://127.0.0.1:{port}"
        if all(c[0] != u for c in candidates):
            candidates.append((u, ""))

    for url, secret in candidates:
        tried.append(url)
        try:
            ver = clash_api_request(url, "/version", secret=secret, timeout=0.6)
            return {
                "found": True,
                "url": url,
                "secret": secret,
                "version": ver.get("version", "unknown"),
                "meta": ver.get("meta", True),
            }
        except urllib.error.HTTPError as he:
            if he.code == 401:
                return {
                    "found": True,
                    "url": url,
                    "secret": secret,
                    "needsSecret": True,
                    "version": "需要填写 Secret",
                }
        except Exception:
            continue

    return {"found": False, "tried": tried}


# ---------------- Processes, Installed Apps & Shortcut Resolution ----------------

def get_window_titles_by_pid() -> dict:
    titles = {}
    try:
        user32 = ctypes.windll.user32
        WNDENUMPROC = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)

        def callback(hwnd, _lparam):
            if user32.IsWindowVisible(hwnd):
                length = user32.GetWindowTextLengthW(hwnd)
                if length > 0:
                    buf = ctypes.create_unicode_buffer(length + 1)
                    user32.GetWindowTextW(hwnd, buf, length + 1)
                    title = buf.value.strip()
                    if title:
                        pid = ctypes.c_ulong()
                        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
                        if pid.value not in titles:
                            titles[pid.value] = title
            return True

        user32.EnumWindows(WNDENUMPROC(callback), 0)
    except Exception:
        pass
    return titles


def get_running_processes() -> list:
    win_titles = get_window_titles_by_pid()
    by_name = {}

    for proc in psutil.process_iter(["pid", "name", "exe"]):
        try:
            info = proc.info
            name = (info.get("name") or "").strip()
            if not name or name.lower() in ("system idle process", "system", "registry"):
                continue
            if not name.lower().endswith(".exe"):
                continue
            exe_path = info.get("exe") or ""
            title = win_titles.get(info.get("pid"), "")
            key = name.lower()
            existing = by_name.get(key)
            if not existing:
                by_name[key] = {
                    "name": name,
                    "title": title,
                    "path": exe_path,
                    "hasWindow": bool(title),
                }
            else:
                if not existing["path"] and exe_path:
                    existing["path"] = exe_path
                if not existing["title"] and title:
                    existing["title"] = title
                    existing["hasWindow"] = True
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            continue

    result = list(by_name.values())
    result.sort(key=lambda x: (not x["hasWindow"], x["name"].lower()))
    return result


def resolve_lnk_target(lnk_path: str) -> str:
    if not HAS_WIN32COM:
        return ""
    try:
        pythoncom.CoInitialize()
        shell = win32com.client.Dispatch("WScript.Shell")
        shortcut = shell.CreateShortCut(lnk_path)
        return shortcut.Targetpath or ""
    except Exception:
        return ""
    finally:
        try:
            pythoncom.CoUninitialize()
        except Exception:
            pass


def resolve_dropped_paths(paths: list) -> dict:
    apps = []
    yamls = []
    for p in paths:
        if not p or not os.path.exists(p):
            continue
        ext = Path(p).suffix.lower()
        if ext in (".yaml", ".yml"):
            yamls.append(p)
        elif ext == ".lnk":
            target = resolve_lnk_target(p)
            if target and target.lower().endswith(".exe"):
                apps.append(
                    {
                        "displayName": Path(p).stem,
                        "name": os.path.basename(target),
                        "path": target,
                    }
                )
        elif ext == ".exe":
            apps.append(
                {
                    "displayName": Path(p).stem,
                    "name": os.path.basename(p),
                    "path": p,
                }
            )
    return {"apps": apps, "yamls": yamls}


_INSTALLED_APPS_CACHE = {"ts": 0.0, "apps": []}


def get_installed_apps(force_refresh: bool = False) -> list:
    now = time.time()
    if not force_refresh and _INSTALLED_APPS_CACHE["apps"] and (now - _INSTALLED_APPS_CACHE["ts"] < 60):
        return _INSTALLED_APPS_CACHE["apps"]

    skip_re = re.compile(r"(unins|uninstall|setup|update|updater|crash|report|helper|elevat)", re.I)
    by_exe = {}

    # 1. Scan Start Menu shortcuts (.lnk)
    if HAS_WIN32COM:
        try:
            pythoncom.CoInitialize()
            shell = win32com.client.Dispatch("WScript.Shell")
            start_dirs = [
                Path(os.environ.get("ProgramData", r"C:\ProgramData")) / "Microsoft" / "Windows" / "Start Menu" / "Programs",
                Path(os.environ.get("APPDATA", "")) / "Microsoft" / "Windows" / "Start Menu" / "Programs",
            ]
            for sdir in start_dirs:
                if not sdir.is_dir():
                    continue
                for root, _dirs, files in os.walk(sdir):
                    for fn in files:
                        if not fn.lower().endswith(".lnk"):
                            continue
                        if skip_re.search(fn):
                            continue
                        full = os.path.join(root, fn)
                        try:
                            sc = shell.CreateShortCut(full)
                            target = (sc.Targetpath or "").strip()
                            if target and target.lower().endswith(".exe") and os.path.isfile(target):
                                exe_name = os.path.basename(target)
                                if skip_re.search(exe_name):
                                    continue
                                key = exe_name.lower()
                                if key not in by_exe:
                                    by_exe[key] = {
                                        "displayName": Path(fn).stem,
                                        "name": exe_name,
                                        "path": target,
                                        "source": "开始菜单",
                                    }
                        except Exception:
                            continue
        except Exception:
            pass
        finally:
            try:
                pythoncom.CoUninitialize()
            except Exception:
                pass

    # 2. Scan Windows Uninstall Registry for DisplayIcon pointing to .exe
    reg_paths = [
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
    ]
    for root_key, sub_path in reg_paths:
        try:
            with winreg.OpenKey(root_key, sub_path) as key:
                count = winreg.QueryInfoKey(key)[0]
                for i in range(count):
                    try:
                        sub_name = winreg.EnumKey(key, i)
                        with winreg.OpenKey(key, sub_name) as sk:
                            try:
                                dname = str(winreg.QueryValueEx(sk, "DisplayName")[0]).strip()
                            except OSError:
                                continue
                            if not dname:
                                continue
                            try:
                                dicon = str(winreg.QueryValueEx(sk, "DisplayIcon")[0]).strip()
                            except OSError:
                                continue
                            exe_path = dicon.split(",")[0].strip().strip('"')
                            if exe_path.lower().endswith(".exe") and os.path.isfile(exe_path):
                                exe_name = os.path.basename(exe_path)
                                if skip_re.search(exe_name):
                                    continue
                                key_l = exe_name.lower()
                                if key_l not in by_exe:
                                    by_exe[key_l] = {
                                        "displayName": dname,
                                        "name": exe_name,
                                        "path": exe_path,
                                        "source": "已安装程序",
                                    }
                    except OSError:
                        continue
        except OSError:
            continue

    apps = sorted(by_exe.values(), key=lambda x: x["displayName"].lower())
    _INSTALLED_APPS_CACHE["ts"] = now
    _INSTALLED_APPS_CACHE["apps"] = apps
    return apps


def get_clipboard_text() -> str:
    if not HAS_WIN32GUI:
        return ""
    try:
        win32clipboard.OpenClipboard()
        try:
            if win32clipboard.IsClipboardFormatAvailable(win32con.CF_UNICODETEXT):
                return str(win32clipboard.GetClipboardData(win32con.CF_UNICODETEXT) or "").strip()
        finally:
            win32clipboard.CloseClipboard()
    except Exception:
        pass
    return ""


# ---------------- Native Dialogs ----------------

def open_native_file_dialog(file_types, allow_multiple=False):
    if WINDOW_REF is not None:
        res = WINDOW_REF.create_file_dialog(
            webview.FileDialog.OPEN,
            allow_multiple=allow_multiple,
            file_types=file_types,
        )
        if res:
            return res[0] if isinstance(res, (list, tuple)) else str(res)
    return None


def save_native_file_dialog(filename, file_types):
    if WINDOW_REF is not None:
        res = WINDOW_REF.create_file_dialog(
            webview.FileDialog.SAVE,
            save_filename=filename,
            file_types=file_types,
        )
        if res:
            return res[0] if isinstance(res, (list, tuple)) else str(res)
    return None


# ---------------- HTTP Server ----------------

class AppRequestHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return

    def _send_json(self, code: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw) if raw.strip() else {}

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        pathname = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if pathname.startswith("/api/"):
            try:
                if pathname == "/api/store":
                    return self._send_json(200, {"ok": True, "data": load_store()})
                if pathname == "/api/processes":
                    return self._send_json(200, {"ok": True, "processes": get_running_processes()})
                if pathname == "/api/installed-apps":
                    force = qs.get("refresh", ["0"])[0] == "1"
                    return self._send_json(200, {"ok": True, "apps": get_installed_apps(force_refresh=force)})
                if pathname == "/api/flclash-profiles":
                    return self._send_json(200, {"ok": True, "profiles": detect_flclash_profiles()})
                if pathname == "/api/clash/detect":
                    fp = qs.get("filePath", [""])[0]
                    return self._send_json(200, {"ok": True, **auto_detect_clash_controller(fp)})
                if pathname == "/api/yaml-backups":
                    fp = qs.get("filePath", [""])[0]
                    all_bks = load_backups_index()
                    if fp:
                        filtered = [b for b in all_bks if os.path.normcase(b["originalPath"]) == os.path.normcase(fp)]
                    else:
                        filtered = all_bks
                    return self._send_json(200, {"ok": True, "backups": filtered})
                if pathname == "/api/clipboard":
                    return self._send_json(200, {"ok": True, "text": get_clipboard_text()})
                return self._send_json(404, {"ok": False, "error": "未找到接口"})
            except Exception as e:
                return self._send_json(500, {"ok": False, "error": str(e)})

        rel = "index.html" if pathname == "/" else pathname.lstrip("/")
        target = (PUBLIC_DIR / rel).resolve()
        if not str(target).startswith(str(PUBLIC_DIR.resolve())) or not target.is_file():
            self.send_error(404, "Not Found")
            return

        ctype, _ = mimetypes.guess_type(str(target))
        if target.suffix == ".js":
            ctype = "application/javascript; charset=utf-8"
        elif target.suffix in (".html", ".css"):
            ctype = f"{ctype}; charset=utf-8"
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        parsed = urllib.parse.urlsplit(self.path)
        pathname = parsed.path

        try:
            if pathname == "/api/store":
                body = self._read_json()
                save_store(body)
                return self._send_json(200, {"ok": True})

            if pathname == "/api/app/settings":
                body = self._read_json()
                APP_SETTINGS.update(body)
                return self._send_json(200, {"ok": True, "settings": APP_SETTINGS})

            if pathname == "/api/app/quit":
                threading.Thread(target=quit_app_cleanly, daemon=True).start()
                return self._send_json(200, {"ok": True})

            if pathname == "/api/resolve-files":
                body = self._read_json()
                res = resolve_dropped_paths(body.get("paths") or [])
                return self._send_json(200, {"ok": True, **res})

            if pathname == "/api/pick-exe":
                path = open_native_file_dialog(("应用程序或快捷方式 (*.exe;*.lnk)", "所有文件 (*.*)"))
                if not path:
                    return self._send_json(200, {"ok": True, "cancelled": True})
                if path.lower().endswith(".lnk"):
                    target = resolve_lnk_target(path)
                    if target and target.lower().endswith(".exe"):
                        return self._send_json(
                            200,
                            {
                                "ok": True,
                                "cancelled": False,
                                "path": target,
                                "name": os.path.basename(target),
                                "displayName": Path(path).stem,
                            },
                        )
                return self._send_json(
                    200,
                    {"ok": True, "cancelled": False, "path": path, "name": os.path.basename(path)},
                )

            if pathname == "/api/pick-yaml":
                path = open_native_file_dialog(("Clash 配置文件 (*.yaml;*.yml)", "所有文件 (*.*)"))
                if not path:
                    return self._send_json(200, {"ok": True, "cancelled": True})
                content = Path(path).read_text(encoding="utf-8", errors="replace")
                parsed_yaml = parse_clash_yaml(content)
                return self._send_json(
                    200,
                    {
                        "ok": True,
                        "cancelled": False,
                        "path": path,
                        "name": os.path.basename(path),
                        "rules": parsed_yaml["rules"],
                        "proxyGroups": parsed_yaml["proxyGroups"],
                        "controller": parsed_yaml["controller"],
                        "secret": parsed_yaml["secret"],
                    },
                )

            if pathname == "/api/load-yaml":
                body = self._read_json()
                fp = body.get("filePath", "")
                if not fp or not os.path.isfile(fp):
                    return self._send_json(404, {"ok": False, "error": "文件不存在"})
                content = Path(fp).read_text(encoding="utf-8", errors="replace")
                parsed_yaml = parse_clash_yaml(content)
                return self._send_json(
                    200,
                    {
                        "ok": True,
                        "path": fp,
                        "name": os.path.basename(fp),
                        "rules": parsed_yaml["rules"],
                        "proxyGroups": parsed_yaml["proxyGroups"],
                        "controller": parsed_yaml["controller"],
                        "secret": parsed_yaml["secret"],
                    },
                )

            if pathname == "/api/save-yaml":
                body = self._read_json()
                fp = body.get("filePath", "")
                if not fp or not os.path.isfile(fp):
                    return self._send_json(404, {"ok": False, "error": "目标 YAML 文件不存在"})
                original = Path(fp).read_text(encoding="utf-8", errors="replace")
                mode = body.get("mode") or "replace"
                bk = create_yaml_backup(fp, original, reason=f"写入前备份 ({mode})")
                updated = update_yaml_rules_section(original, body.get("rules") or [], mode)
                Path(fp).write_text(updated, encoding="utf-8")
                return self._send_json(200, {"ok": True, "filePath": fp, "backupPath": bk["besidePath"], "backup": bk})

            if pathname == "/api/restore-yaml-backup":
                body = self._read_json()
                bid = body.get("backupId", "")
                entries = load_backups_index()
                target_bk = next((b for b in entries if b["id"] == bid), None)
                if not target_bk or not os.path.isfile(target_bk["backupPath"]):
                    return self._send_json(404, {"ok": False, "error": "备份文件不存在"})
                orig_path = target_bk["originalPath"]
                if os.path.isfile(orig_path):
                    cur_content = Path(orig_path).read_text(encoding="utf-8", errors="replace")
                    create_yaml_backup(orig_path, cur_content, reason="回滚前自动快照")
                restored_content = Path(target_bk["backupPath"]).read_text(encoding="utf-8", errors="replace")
                Path(orig_path).write_text(restored_content, encoding="utf-8")
                parsed_yaml = parse_clash_yaml(restored_content)
                return self._send_json(
                    200,
                    {
                        "ok": True,
                        "path": orig_path,
                        "name": os.path.basename(orig_path),
                        "rules": parsed_yaml["rules"],
                        "proxyGroups": parsed_yaml["proxyGroups"],
                    },
                )

            if pathname == "/api/save-file":
                body = self._read_json()
                filename = body.get("filename") or "flclash-rules.txt"
                content = body.get("content") or ""
                ext = Path(filename).suffix.lower()
                if ext == ".js":
                    ftypes = ("JavaScript 覆写脚本 (*.js)", "所有文件 (*.*)")
                else:
                    ftypes = ("YAML 文件 (*.yaml;*.yml)", "所有文件 (*.*)")
                out_path = save_native_file_dialog(filename, ftypes)
                if not out_path:
                    return self._send_json(200, {"ok": True, "cancelled": True})
                Path(out_path).write_text(content, encoding="utf-8")
                return self._send_json(200, {"ok": True, "cancelled": False, "path": out_path})

            # ---- FL Clash External Controller API Proxy ----
            if pathname == "/api/clash/test":
                body = self._read_json()
                res = clash_api_request(body.get("url", ""), "/version", body.get("secret", ""), timeout=2.5)
                return self._send_json(200, {"ok": True, "data": res})

            if pathname == "/api/clash/connections":
                body = self._read_json()
                res = clash_api_request(body.get("url", ""), "/connections", body.get("secret", ""), timeout=2.5)
                raw_conns = res.get("connections") or []
                simplified = []
                for c in raw_conns:
                    meta = c.get("metadata") or {}
                    simplified.append(
                        {
                            "id": c.get("id", ""),
                            "host": meta.get("host") or "",
                            "dstIP": meta.get("destinationIP") or "",
                            "dstPort": str(meta.get("destinationPort") or ""),
                            "network": meta.get("network") or "",
                            "process": meta.get("process") or "",
                            "processPath": meta.get("processPath") or "",
                            "rule": c.get("rule") or "",
                            "rulePayload": c.get("rulePayload") or "",
                            "chains": c.get("chains") or [],
                            "upload": c.get("upload") or 0,
                            "download": c.get("download") or 0,
                            "start": c.get("start") or "",
                        }
                    )
                return self._send_json(
                    200,
                    {
                        "ok": True,
                        "downloadTotal": res.get("downloadTotal", 0),
                        "uploadTotal": res.get("uploadTotal", 0),
                        "connections": simplified,
                    },
                )

            if pathname == "/api/clash/close-connection":
                body = self._read_json()
                cid = urllib.parse.quote(body.get("id", ""), safe="")
                clash_api_request(body.get("url", ""), f"/connections/{cid}", body.get("secret", ""), method="DELETE", timeout=2.5)
                return self._send_json(200, {"ok": True})

            if pathname == "/api/clash/reload":
                body = self._read_json()
                fp = body.get("filePath") or ""
                payload = {"path": fp} if fp else {}
                clash_api_request(
                    body.get("url", ""),
                    "/configs?force=true",
                    body.get("secret", ""),
                    method="PUT",
                    payload=payload,
                    timeout=4.0,
                )
                return self._send_json(200, {"ok": True})

            return self._send_json(404, {"ok": False, "error": "未找到接口"})
        except urllib.error.HTTPError as he:
            return self._send_json(502, {"ok": False, "error": f"FL Clash 接口返回 HTTP {he.code}（请检查 Secret 或控制端口）"})
        except urllib.error.URLError as ue:
            return self._send_json(502, {"ok": False, "error": f"无法连接到 FL Clash 控制端口：{ue.reason}"})
        except Exception as e:
            return self._send_json(500, {"ok": False, "error": str(e)})


# ---------------- Native Window, Tray & Global Hotkeys ----------------

def bring_window_to_front():
    global WINDOW_HIDDEN
    if WINDOW_REF is None:
        return
    try:
        WINDOW_REF.show()
        WINDOW_REF.restore()
        WINDOW_HIDDEN = False
    except Exception:
        pass
    try:
        hwnd = ctypes.windll.user32.FindWindowW(None, WINDOW_TITLE)
        if hwnd:
            ctypes.windll.user32.ShowWindow(hwnd, 9)  # SW_RESTORE
            ctypes.windll.user32.SetForegroundWindow(hwnd)
    except Exception:
        pass


def toggle_window_visibility():
    global WINDOW_HIDDEN
    if WINDOW_REF is None:
        return
    if WINDOW_HIDDEN:
        bring_window_to_front()
    else:
        try:
            WINDOW_REF.hide()
            WINDOW_HIDDEN = True
        except Exception:
            pass


def trigger_clipboard_quick_add():
    text = get_clipboard_text()
    bring_window_to_front()
    if WINDOW_REF is not None:
        try:
            WINDOW_REF.evaluate_js(f"window.__onQuickClipboardCapture && window.__onQuickClipboardCapture({json.dumps(text)})")
        except Exception:
            pass


def quit_app_cleanly():
    global QUITTING
    QUITTING = True
    if TRAY_MANAGER is not None:
        TRAY_MANAGER.stop()
    if WINDOW_REF is not None:
        try:
            WINDOW_REF.destroy()
        except Exception:
            pass
    os._exit(0)


class Win32TrayAndHotkeyManager:
    WM_TRAY = win32con.WM_USER + 20 if HAS_WIN32GUI else 0
    HOTKEY_TOGGLE = 101
    HOTKEY_CLIPBOARD = 102
    CMD_SHOW = 1001
    CMD_CLIPBOARD = 1002
    CMD_QUIT = 1003

    def __init__(self, ico_path: Path):
        self.ico_path = ico_path
        self.hwnd = None
        self.hicon = None
        self._thread = None

    def start(self):
        if not HAS_WIN32GUI:
            return
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def stop(self):
        if self.hwnd and HAS_WIN32GUI:
            try:
                win32gui.PostMessage(self.hwnd, win32con.WM_CLOSE, 0, 0)
            except Exception:
                pass

    def _run(self):
        try:
            wc = win32gui.WNDCLASS()
            wc.hInstance = win32api.GetModuleHandle(None)
            wc.lpszClassName = "FLClashRuleEditorTrayWindow"
            wc.lpfnWndProc = self._wnd_proc
            try:
                win32gui.RegisterClass(wc)
            except Exception:
                pass

            self.hwnd = win32gui.CreateWindow(
                wc.lpszClassName,
                "FLClashRuleEditorTray",
                0,
                0, 0, 0, 0,
                0, 0, wc.hInstance, None,
            )

            # Load tray icon
            if self.ico_path.exists():
                self.hicon = win32gui.LoadImage(
                    0,
                    str(self.ico_path),
                    win32con.IMAGE_ICON,
                    16,
                    16,
                    win32con.LR_LOADFROMFILE,
                )
            else:
                self.hicon = win32gui.LoadIcon(0, win32con.IDI_APPLICATION)

            nid = (
                self.hwnd,
                0,
                win32gui.NIF_ICON | win32gui.NIF_MESSAGE | win32gui.NIF_TIP,
                self.WM_TRAY,
                self.hicon,
                "FL Clash 规则快速编辑器 · 构建by星汐&zejiew",
            )
            win32gui.Shell_NotifyIcon(win32gui.NIM_ADD, nid)

            # Register global hotkeys: Ctrl+Alt+R (show/hide) & Ctrl+Alt+E (clipboard quick add)
            MOD_ALT = 0x0001
            MOD_CONTROL = 0x0002
            ctypes.windll.user32.RegisterHotKey(self.hwnd, self.HOTKEY_TOGGLE, MOD_CONTROL | MOD_ALT, ord("R"))
            ctypes.windll.user32.RegisterHotKey(self.hwnd, self.HOTKEY_CLIPBOARD, MOD_CONTROL | MOD_ALT, ord("E"))

            win32gui.PumpMessages()
        except Exception:
            pass

    def _show_menu(self):
        menu = win32gui.CreatePopupMenu()
        win32gui.AppendMenu(menu, win32con.MF_STRING, self.CMD_SHOW, "打开主窗口 (Ctrl+Alt+R)")
        win32gui.AppendMenu(menu, win32con.MF_STRING, self.CMD_CLIPBOARD, "从剪贴板快速排除 (Ctrl+Alt+E)")
        win32gui.AppendMenu(menu, win32con.MF_SEPARATOR, 0, "")
        win32gui.AppendMenu(menu, win32con.MF_STRING, self.CMD_QUIT, "退出程序")
        pos = win32gui.GetCursorPos()
        win32gui.SetForegroundWindow(self.hwnd)
        win32gui.TrackPopupMenu(menu, win32con.TPM_LEFTALIGN, pos[0], pos[1], 0, self.hwnd, None)
        win32gui.PostMessage(self.hwnd, win32con.WM_NULL, 0, 0)

    def _wnd_proc(self, hwnd, msg, wparam, lparam):
        if msg == self.WM_TRAY:
            if lparam in (win32con.WM_LBUTTONDBLCLK, win32con.WM_LBUTTONUP):
                bring_window_to_front()
            elif lparam == win32con.WM_RBUTTONUP:
                self._show_menu()
            return 0
        if msg == win32con.WM_HOTKEY:
            if APP_SETTINGS.get("hotkeyEnabled", True):
                if wparam == self.HOTKEY_TOGGLE:
                    toggle_window_visibility()
                elif wparam == self.HOTKEY_CLIPBOARD:
                    trigger_clipboard_quick_add()
            return 0
        if msg == win32con.WM_COMMAND:
            cmd = win32api.LOWORD(wparam)
            if cmd == self.CMD_SHOW:
                bring_window_to_front()
            elif cmd == self.CMD_CLIPBOARD:
                trigger_clipboard_quick_add()
            elif cmd == self.CMD_QUIT:
                threading.Thread(target=quit_app_cleanly, daemon=True).start()
            return 0
        if msg == win32con.WM_CLOSE:
            try:
                ctypes.windll.user32.UnregisterHotKey(hwnd, self.HOTKEY_TOGGLE)
                ctypes.windll.user32.UnregisterHotKey(hwnd, self.HOTKEY_CLIPBOARD)
                win32gui.Shell_NotifyIcon(win32gui.NIM_DELETE, (hwnd, 0))
            except Exception:
                pass
            win32gui.DestroyWindow(hwnd)
            return 0
        if msg == win32con.WM_DESTROY:
            win32gui.PostQuitMessage(0)
            return 0
        return win32gui.DefWindowProc(hwnd, msg, wparam, lparam)


def apply_window_icon(window_title: str, ico_path: Path):
    if not ico_path.exists():
        return
    try:
        user32 = ctypes.windll.user32
        hicon_big = user32.LoadImageW(0, str(ico_path), 1, 48, 48, 0x0010)
        hicon_small = user32.LoadImageW(0, str(ico_path), 1, 16, 16, 0x0010)
        if not hicon_big and not hicon_small:
            return
        for _ in range(30):
            hwnd = user32.FindWindowW(None, window_title)
            if hwnd:
                if hicon_big:
                    user32.SendMessageW(hwnd, 0x0080, 1, hicon_big)
                if hicon_small:
                    user32.SendMessageW(hwnd, 0x0080, 0, hicon_small)
                break
            time.sleep(0.1)
    except Exception:
        pass


def main():
    # Initialize persisted settings
    load_store()

    server = ThreadingHTTPServer(("127.0.0.1", 0), AppRequestHandler)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()

    global WINDOW_REF, TRAY_MANAGER, WINDOW_HIDDEN
    WINDOW_REF = webview.create_window(
        title=WINDOW_TITLE,
        url=f"http://127.0.0.1:{port}/",
        width=1420,
        height=880,
        min_size=(1020, 660),
        background_color="#0f172a",
    )

    TRAY_MANAGER = Win32TrayAndHotkeyManager(ICON_PATH)
    TRAY_MANAGER.start()

    def on_shown():
        threading.Thread(target=apply_window_icon, args=(WINDOW_TITLE, ICON_PATH), daemon=True).start()

    def on_loaded():
        try:
            def handle_drop(e):
                files = (e.get("dataTransfer") or {}).get("files") or []
                paths = [f.get("pywebviewFullPath") for f in files if f.get("pywebviewFullPath")]
                if paths:
                    resolved = resolve_dropped_paths(paths)
                    WINDOW_REF.evaluate_js(
                        f"window.__onNativeFileDrop && window.__onNativeFileDrop({json.dumps(resolved, ensure_ascii=False)})"
                    )

            WINDOW_REF.dom.document.events.dragover += DOMEventHandler(lambda e: None, prevent_default=True)
            WINDOW_REF.dom.document.events.drop += DOMEventHandler(handle_drop, prevent_default=True, stop_propagation=True)
        except Exception:
            pass

    def on_closing():
        global WINDOW_HIDDEN
        if QUITTING:
            return True
        if APP_SETTINGS.get("minimizeToTray", True) and HAS_WIN32GUI:
            try:
                WINDOW_REF.hide()
                WINDOW_HIDDEN = True
                return False  # Prevent destroy; stay in system tray
            except Exception:
                return True
        return True

    WINDOW_REF.events.shown += on_shown
    WINDOW_REF.events.loaded += on_loaded
    WINDOW_REF.events.closing += on_closing

    try:
        webview.start(gui="edgechromium", icon=str(ICON_PATH) if ICON_PATH.exists() else None)
    except TypeError:
        webview.start(gui="edgechromium")
    finally:
        if TRAY_MANAGER is not None:
            TRAY_MANAGER.stop()
        server.shutdown()


if __name__ == "__main__":
    main()
