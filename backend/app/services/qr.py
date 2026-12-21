"""Feature #4 — Digital Food Passport QR (Python qrcode library per slide 7).

The QR encodes a batch traceability reference/link only. It is NOT proof that
food is safe; the UI and payload labels say so explicitly.
"""

from __future__ import annotations

import io

import qrcode
from qrcode.image.styledpil import StyledPilImage
from qrcode.image.styles.colormasks import SolidFillColorMask

from ..config import get_settings

SETTINGS = get_settings()


def batch_qr_payload(batch: dict) -> str:
    base = SETTINGS.public_base_url.rstrip("/")
    deep_link = f"{base}/#/feature/4?batch={batch.get('id')}"
    return (
        f"MEALMITRA|BATCH={batch.get('id')}|SITE={batch.get('siteId')}|"
        f"TRACE={deep_link}|NOTE=Traceability record only; NOT proof of food safety."
    )


def make_batch_qr_png(batch: dict) -> bytes:
    qr = qrcode.QRCode(box_size=6, border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(batch_qr_payload(batch))
    qr.make(fit=True)
    img = qr.make_image(
        image_factory=StyledPilImage,
        color_mask=SolidFillColorMask(back_color=(255, 255, 255), front_color=(18, 59, 47)),
    ).convert("RGB")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    return buffer.getvalue()
