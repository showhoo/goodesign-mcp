---
name: goodesign-interior-design
description: Use the Goodesign AI MCP server to virtually stage empty rooms, redesign interiors across 34 style presets (31 style guides on /styles), enhance/upscale photos, edit exteriors, and place products into photorealistic lifestyle scenes.
---

# Goodesign AI MCP Skill

When the user asks to stage a room, redesign an interior, enhance/upscale a real-estate photo, edit an exterior photo, or generate e-commerce product scenes:

## 1. Discover Capabilities & Check Quota
- Call `list_tools` before guessing any `solution` slug or required field (`requires_extra`, `supports_exact_text`, presets).
- Call `list_styles` to inspect valid `style` IDs (34 Studio/MCP style presets corresponding to 31 style guide pages on `/styles`, such as `japandi`, `minimalist`, `scandinavian`, `quiet-luxury`), `room` values, and `placement` values.
- Call `get_account_status` to check `credits` and active rate limits (`free` vs `paid`). Warn the user if `credits_remaining <= 5`.

## 2. Choose the Right Tool (1 credit = 1 generated image)
- **Room / Exterior photo edits (`edit_room_photo`)**: 19 solutions, including `virtual-staging`, `empty-your-space`, `redesign-furnished-rooms`, `interior-home-renovation`, `repaint-wall`, `day-to-dusk`, `sky-replacement`, `object-removal`, `add-pool`, `image-enhancement`, `image-upscale`, `lawn-replacement`, `render-exterior-structures`, `add-furniture-objects`, `swap-furniture-objects`, `furniture-facelift`, `restyle-surfaces`, `seasonal-reset`, and `festive-flip`.
- **Product cutout placement (`generate_product_scene`)**:
  - `mode: "stage"` (default): requires `room`, `placement`, and `style`.
  - `mode: "edit"`: requires `custom` editing instructions.

## 3. Supply Input Images
- Provide **exactly one** of:
  - `image_url`: public HTTPS URL (JPG/PNG/WebP, max 10 MB) — or a previously returned Goodesign signed `image_url` to chain edits (e.g. `virtual-staging` -> `image-upscale`).
  - `upload_id`: returned by `POST https://www.goodesign.io/api/mcp/upload` (reusable for 1 hour across multiple styles).
  - `local_image_path`: when running through the `goodesign-mcp` stdio bridge, uploads local files automatically and accepts `save_to_path` (jailed inside `GOODESIGN_OUTPUT_DIR`).

## 4. Polling & Error Handling
- Wait up to `wait_seconds: 15` (default). If `status === "pending"`, poll `get_generation_job` with `job_id` every 5 seconds.
- Pass a UUIDv4 `idempotency_key` when retrying transient network failures so credits are never double-charged.
- Do NOT blindly retry `NO_CREDITS`, `MODERATION_BLOCKED`, or `EXTERIOR_PHOTO_FOR_INTERIOR_TOOL` without changing inputs or guiding the user.
