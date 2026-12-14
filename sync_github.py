"""
Dong bo toan bo thu muc Tro-Ly-Giao-Vien len GitHub trong 1 commit duy nhat
bang GitHub REST API (khong can cai Git).
"""
import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request

OWNER = "anhkiet5460"
REPO = "tro-ly-GV"
BRANCH = "main"

SKIP_NAMES = {".git", "__pycache__", "node_modules", ".DS_Store"}


def api_request(method, path, token, payload=None):
    url = f"https://api.github.com{path}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "User-Agent": "Tro-Ly-Giao-Vien-Deployer",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"GitHub API {e.code} ({path}): {body[:300]}")


def clean_token(raw):
    # Loai bo khoang trang, dau ngoac, ky tu dieu khien (^V) neu dan bi loi
    return re.sub(r"[\s\"'\x00-\x1f]+", "", str(raw or ""))


def collect_files(root_dir):
    files = []
    for dirpath, dirnames, filenames in os.walk(root_dir):
        dirnames[:] = [d for d in dirnames if d not in SKIP_NAMES]
        for fn in filenames:
            if fn in SKIP_NAMES or fn.endswith(".pyc"):
                continue
            full = os.path.join(dirpath, fn)
            rel = os.path.relpath(full, root_dir).replace("\\", "/")
            files.append((rel, full))
    return sorted(files)


def main():
    root_dir = os.path.dirname(os.path.abspath(__file__))
    token = clean_token(os.environ.get("GITHUB_TOKEN", ""))
    from_env = bool(token)

    if not token:
        print("=== DONG BO CODE LEN GITHUB (anhkiet5460/tro-ly-GV) ===")
        print("Tao token tai: https://github.com/settings/tokens/new (tich quyen 'repo')")
        print("Luu y: Dung Ctrl+V hoac chuot phai de dan token (bat dau bang ghp_ hoac github_pat_), sau do nhan Enter.")
        token = clean_token(input("Dan GitHub Token: "))

    if not token:
        print("Chua nhap token. Huy cap nhat.")
        sys.exit(1)

    masked = f"{token[:6]}...{token[-4:]}" if len(token) > 12 else "***"
    print(f"Dang xac thuc token ({masked}, nguon: {'bien moi truong GITHUB_TOKEN' if from_env else 'nhap tay'})...")
    try:
        me = api_request("GET", "/user", token)
        print(f"Xac thuc thanh cong voi tai khoan: {me.get('login', 'OK')}")
    except Exception as exc:
        print(f"\nLOI XAC THUC TOKEN: {exc}")
        print("Goi y:")
        print(" - Kiem tra xem token co bat dau bang 'ghp_' hoac 'github_pat_' khong.")
        print(" - Neu ban dang dung bien moi truong GITHUB_TOKEN cu, hay xoa hoac cap nhat lai.")
        print(" - Tao token moi tai https://github.com/settings/tokens/new (chon scope 'repo').")
        sys.exit(1)

    print(f"1. Dang kiem tra nhanh '{BRANCH}' cua {OWNER}/{REPO}...")
    ref = api_request("GET", f"/repos/{OWNER}/{REPO}/git/ref/heads/{BRANCH}", token)
    base_commit_sha = ref["object"]["sha"]
    base_commit = api_request("GET", f"/repos/{OWNER}/{REPO}/git/commits/{base_commit_sha}", token)
    base_tree_sha = base_commit["tree"]["sha"]

    files = collect_files(root_dir)
    print(f"2. Dang tai len {len(files)} tep len GitHub...")
    tree_items = []
    for rel, full in files:
        with open(full, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("ascii")
        blob = api_request(
            "POST",
            f"/repos/{OWNER}/{REPO}/git/blobs",
            token,
            {"content": b64, "encoding": "base64"},
        )
        tree_items.append({"path": rel, "mode": "100644", "type": "blob", "sha": blob["sha"]})
        print(f"   + {rel}")

    print("3. Dang tao commit va cap nhat nhanh main...")
    new_tree = api_request(
        "POST",
        f"/repos/{OWNER}/{REPO}/git/trees",
        token,
        {"base_tree": base_tree_sha, "tree": tree_items},
    )
    new_commit = api_request(
        "POST",
        f"/repos/{OWNER}/{REPO}/git/commits",
        token,
        {
            "message": "Cap nhat ung dung Tro ly Giao vien (KHBD 5512, ATM, Kiem tra Test Pyodide)",
            "tree": new_tree["sha"],
            "parents": [base_commit_sha],
        },
    )
    api_request(
        "PATCH",
        f"/repos/{OWNER}/{REPO}/git/refs/heads/{BRANCH}",
        token,
        {"sha": new_commit["sha"], "force": False},
    )
    print("\nTHANH CONG! Da day toan bo code moi len GitHub.")
    print("Doi ~1-2 phut de GitHub Pages cap nhat roi nhan Ctrl+F5 tai:")
    print("https://anhkiet5460.github.io/tro-ly-GV/")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"\nLOI: {exc}")
        sys.exit(1)
