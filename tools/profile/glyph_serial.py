"""Private serial adapter for the Senscope CLI. One session, one port, no retries."""

import base64
import json
import os
import sys
import time

# COBS and the actual protocol live in the JS libraries shared with the web client.
MAX_FRAME = 32768
MAX_REQUEST = 8258
REPLY_TIMEOUT = 60


def choose_port(ports, requested):
    # CDC can enumerate before the Configurator changes its product ID.
    # USB matching narrows the chooser. The shared client checks firmware
    # identity and the release contract before any storage access.
    matches = [
        p.device for p in ports
        if p.vid == 0x2E8A and p.pid in (0x000A, 0x1092)
        and (requested is None or requested == p.device)
    ]
    if not matches:
        raise ValueError("No matching Glyph USB port. Connect in Configurator mode and check --port.")
    if len(matches) != 1:
        raise ValueError("Multiple matching ports. Specify --port using one of " + ", ".join(matches))
    return matches[0]


def exchange(device, request):
    if not 2 <= len(request) <= MAX_REQUEST or request[-1] != 0 or 0 in request[:-1]:
        raise ValueError("Malformed serial request.")
    if device.in_waiting:
        raise ValueError("Unexpected data before request. Close other serial tools and reconnect.")
    if device.write(request) != len(request):
        raise OSError("Incomplete serial transfer.")
    deadline = time.monotonic() + REPLY_TIMEOUT
    frame = bytearray()
    sync = 0
    while time.monotonic() < deadline:
        chunk = device.read(max(1, min(device.in_waiting, 4096)))
        if not frame:
            data = chunk.lstrip(b'\x00')
            sync += len(chunk) - len(data)
            if sync > 8:
                raise ValueError("Excess serial synchronization bytes.")
            chunk = data
        frame.extend(chunk)
        if len(frame) > MAX_FRAME:
            raise ValueError("Oversized serial reply.")
        if 0 in chunk:
            if frame.index(0) != len(frame) - 1:
                raise ValueError("Extra data after serial reply.")
            return frame[:-1]
    raise TimeoutError("Timed out waiting for a complete reply from Glyph.")


def send(**message):
    print(json.dumps(message), flush=True)


def main():
    try:
        import serial
        from serial.tools import list_ports
    except ImportError as cause:
        raise ImportError("Install pyserial==3.5 in the selected Python environment.") from cause
    if serial.__version__ != "3.5":
        raise ValueError("Use pyserial==3.5 in the selected Python environment.")
    name = choose_port(list_ports.comports(), sys.argv[1] if len(sys.argv) > 1 else None)
    device = serial.Serial(port=None, baudrate=115200, timeout=0.25, write_timeout=5,
                           exclusive=True)
    device.port = name
    device.dtr = True
    device.rts = False
    with device:
        if os.name == 'posix':
            # pySerial takes an advisory flock on POSIX. Also exclude future opens
            # from applications that don't use advisory locks.
            import fcntl
            import termios
            fcntl.ioctl(device.fileno(), termios.TIOCEXCL)
        send(ready=True)
        for line in sys.stdin.buffer:
            request = base64.b64decode(line.rstrip(b'\r\n'), validate=True)
            response = exchange(device, request)
            send(reply=base64.b64encode(response).decode('ascii'))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        send(error=str(error))
        sys.exit(1)
