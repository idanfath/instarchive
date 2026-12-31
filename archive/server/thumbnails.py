import hashlib
import os
import shutil
import subprocess
import threading

WORKERS = threading.Semaphore(max(3, min(8, (os.cpu_count() or 4) - 2)))


def thumbnail(path, cache, full):
    key = hashlib.sha256(
        f"{path}:{path.stat().st_mtime_ns}:{full}".encode()
    ).hexdigest()
    output = cache / (key + ".jpg")
    if output.is_file():
        return output
    if path.suffix.lower() == ".heic" and shutil.which("magick"):
        cmd = [
            "magick",
            str(path) + "[0]",
            "-auto-orient",
            "-thumbnail",
            "2048x2048>" if full else "420x640>",
            "jpeg:-",
        ]
    elif shutil.which("ffmpeg"):
        cmd = [
            "ffmpeg",
            "-loglevel",
            "error",
            "-threads",
            "1",
            "-protocol_whitelist",
            "file",
            "-i",
            str(path),
            "-frames:v",
            "1",
            "-vf",
            "scale=420:640:force_original_aspect_ratio=decrease",
            "-threads",
            "1",
            "-q:v",
            "4",
            "-f",
            "mjpeg",
            "-",
        ]
    else:
        return path
    with WORKERS:
        try:
            data = subprocess.run(
                cmd, capture_output=True, timeout=15, check=True
            ).stdout
        except (subprocess.SubprocessError, OSError):
            return path
        if data:
            cache.mkdir(exist_ok=True)
            temp = cache / f"{key}.{threading.get_ident()}.tmp"
            temp.write_bytes(data)
            temp.replace(output)
            return output
    return path
