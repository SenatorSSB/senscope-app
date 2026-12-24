from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import struct
import zlib

EXPECTED_PNG_FIXTURE_SIZE = 256

_PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
_IHDR_CHUNK_TYPE = b"IHDR"
_IDAT_CHUNK_TYPE = b"IDAT"
_IEND_CHUNK_TYPE = b"IEND"


@dataclass(frozen=True)
class PngFixture:
    path: Path
    width: int
    height: int


@dataclass(frozen=True)
class PngRawCoord:
    raw_x: int
    raw_y: int


class PngFixtureImportError(ValueError):
    pass


@dataclass(frozen=True)
class PngImage:
    path: Path
    width: int
    height: int
    pixels: tuple[tuple[str, ...], ...]


def read_png_fixture(path: Path | str) -> PngFixture:
    png_path = Path(path)
    width, height, _bit_depth, _color_type, _data = _read_png_chunks(png_path)

    return PngFixture(path=png_path, width=width, height=height)


def read_png_image(path: Path | str) -> PngImage:
    png_path = Path(path)
    width, height, bit_depth, color_type, compressed_data = _read_png_chunks(png_path)

    if bit_depth != 8:
        raise PngFixtureImportError(f"{png_path} uses unsupported PNG bit depth {bit_depth}")

    bytes_per_pixel = {2: 3, 6: 4}.get(color_type)
    if bytes_per_pixel is None:
        raise PngFixtureImportError(f"{png_path} uses unsupported PNG color type {color_type}")

    decompressed = zlib.decompress(compressed_data)
    row_stride = width * bytes_per_pixel
    cursor = 0
    previous = [0] * row_stride
    rows: list[tuple[str, ...]] = []

    for _row_index in range(height):
        filter_type = decompressed[cursor]
        cursor += 1
        scanline = list(decompressed[cursor : cursor + row_stride])
        cursor += row_stride
        unfiltered = _unfilter_scanline(
            scanline,
            previous,
            bytes_per_pixel=bytes_per_pixel,
            filter_type=filter_type,
            png_path=png_path,
        )
        previous = unfiltered
        rows.append(
            tuple(
                _rgb_hex(unfiltered[index], unfiltered[index + 1], unfiltered[index + 2])
                for index in range(0, row_stride, bytes_per_pixel)
            )
        )

    return PngImage(path=png_path, width=width, height=height, pixels=tuple(rows))


def _read_png_chunks(png_path: Path) -> tuple[int, int, int, int, bytes]:
    width: int | None = None
    height: int | None = None
    bit_depth: int | None = None
    color_type: int | None = None
    idat_chunks: list[bytes] = []

    with png_path.open("rb") as png_file:
        signature = png_file.read(8)
        if signature != _PNG_SIGNATURE:
            raise PngFixtureImportError(f"{png_path} is not a PNG file")

        while True:
            chunk_length_bytes = png_file.read(4)
            if len(chunk_length_bytes) == 0:
                break
            chunk_type = png_file.read(4)
            if len(chunk_length_bytes) != 4 or len(chunk_type) != 4:
                raise PngFixtureImportError(f"{png_path} has a truncated PNG chunk")

            chunk_length = struct.unpack(">I", chunk_length_bytes)[0]
            chunk = png_file.read(chunk_length)
            png_file.read(4)

            if chunk_type == _IHDR_CHUNK_TYPE:
                if chunk_length < 13:
                    raise PngFixtureImportError(f"{png_path} has an invalid IHDR chunk")
                width, height, bit_depth, color_type, _, _, _ = struct.unpack(
                    ">IIBBBBB", chunk[:13]
                )
            elif chunk_type == _IDAT_CHUNK_TYPE:
                idat_chunks.append(chunk)
            elif chunk_type == _IEND_CHUNK_TYPE:
                break

    if width is None or height is None or bit_depth is None or color_type is None:
        raise PngFixtureImportError(f"{png_path} is missing an IHDR chunk")

    return width, height, bit_depth, color_type, b"".join(idat_chunks)


def _unfilter_scanline(
    scanline: list[int],
    previous: list[int],
    *,
    bytes_per_pixel: int,
    filter_type: int,
    png_path: Path,
) -> list[int]:
    output: list[int] = []

    for index, value in enumerate(scanline):
        left = output[index - bytes_per_pixel] if index >= bytes_per_pixel else 0
        up = previous[index]
        up_left = previous[index - bytes_per_pixel] if index >= bytes_per_pixel else 0

        if filter_type == 0:
            resolved = value
        elif filter_type == 1:
            resolved = value + left
        elif filter_type == 2:
            resolved = value + up
        elif filter_type == 3:
            resolved = value + ((left + up) // 2)
        elif filter_type == 4:
            resolved = value + _paeth_predictor(left, up, up_left)
        else:
            raise PngFixtureImportError(
                f"{png_path} uses unsupported PNG filter type {filter_type}"
            )

        output.append(resolved & 0xFF)

    return output


def _paeth_predictor(left: int, up: int, up_left: int) -> int:
    estimate = left + up - up_left
    left_distance = abs(estimate - left)
    up_distance = abs(estimate - up)
    up_left_distance = abs(estimate - up_left)

    if left_distance <= up_distance and left_distance <= up_left_distance:
        return left
    if up_distance <= up_left_distance:
        return up
    return up_left


def _rgb_hex(red: int, green: int, blue: int) -> str:
    return f"#{red:02X}{green:02X}{blue:02X}"


def pixel_to_raw_coord(
    pixel_x: int,
    pixel_y: int,
    *,
    height: int = EXPECTED_PNG_FIXTURE_SIZE,
) -> PngRawCoord:
    _validate_pixel_axis(pixel_x, "pixel_x")
    _validate_pixel_axis(pixel_y, "pixel_y")
    if height <= 0:
        raise PngFixtureImportError(f"height must be positive, got {height}")
    if pixel_y >= height:
        raise PngFixtureImportError(
            f"pixel_y must be less than height {height}, got {pixel_y}"
        )

    return PngRawCoord(raw_x=pixel_x, raw_y=height - 1 - pixel_y)


def _validate_pixel_axis(value: int, name: str) -> None:
    if not isinstance(value, int):
        raise PngFixtureImportError(f"{name} must be an integer, got {value!r}")
    if value < 0:
        raise PngFixtureImportError(f"{name} must be non-negative, got {value}")
