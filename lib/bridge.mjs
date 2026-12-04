// Pure zero-dependency ESM bridge helpers for goodesign-mcp.
// Testable in isolation without stdin/stdout side effects.

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_SAVE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

export function sniffImageBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: ".png", mime: "image/png" };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg" };
  }
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return { ext: ".webp", mime: "image/webp" };
  }
  return null;
}

export async function validateLocalImagePath(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim() || rawPath.includes("\0")) {
    throw new Error("local_image_path must be a non-empty valid file path.");
  }
  const real = fs.realpathSync(rawPath);
  const st = fs.lstatSync(real);
  if (!st.isFile()) {
    throw new Error("local_image_path must point to a regular file.");
  }
  if (st.size === 0 || st.size > MAX_IMAGE_BYTES) {
    throw new Error("local_image_path file must be non-empty and <= 10 MB.");
  }
  const buf = await fsp.readFile(real);
  const sniffed = sniffImageBuffer(buf);
  if (!sniffed) {
    throw new Error("local_image_path must be a valid JPG, PNG, or WebP image.");
  }
  return { realPath: real, buffer: buf, mime: sniffed.mime };
}

function isInsideRoot(targetPath, rootReal) {
  const rel = path.relative(rootReal, targetPath);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

/**
 * Resolve & jail `save_to_path` strictly inside `allowedRoot`, guarding against
 * `../` traversal, symlink escapes, non-image extensions, and overwriting files.
 */
export async function resolveSandboxedSavePath(requestedPath, allowedRoot) {
  if (typeof requestedPath !== "string" || !requestedPath.trim() || requestedPath.includes("\0")) {
    throw new Error("save_to_path must be a valid relative or contained file path.");
  }
  await fsp.mkdir(allowedRoot, { recursive: true });
  const rootReal = fs.realpathSync(path.resolve(allowedRoot));

  const candidate = path.isAbsolute(requestedPath.trim())
    ? path.resolve(requestedPath.trim())
    : path.resolve(rootReal, requestedPath.trim());

  const ext = path.extname(candidate).toLowerCase();
  if (!ALLOWED_SAVE_EXTS.has(ext)) {
    throw new Error("save_to_path extension must be .png, .jpg, .jpeg, or .webp.");
  }

  // Ensure deepest existing ancestor is inside rootReal before mkdir
  let probe = path.dirname(candidate);
  while (!fs.existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const probeReal = fs.realpathSync(probe);
  if (!isInsideRoot(probeReal, rootReal)) {
    throw new Error("save_to_path escapes the allowed output directory.");
  }

  const targetDir = path.dirname(candidate);
  await fsp.mkdir(targetDir, { recursive: true });
  const realDir = fs.realpathSync(targetDir);
  if (!isInsideRoot(realDir, rootReal)) {
    throw new Error("save_to_path target directory escapes the allowed output directory.");
  }

  const finalBase = path.basename(candidate);
  const finalPath = path.join(realDir, finalBase);
  if (fs.existsSync(finalPath) && fs.lstatSync(finalPath).isSymbolicLink()) {
    throw new Error("Refusing to write through a symbolic link.");
  }
  return { finalPath, ext };
}

export async function writeImageSafely(requestedPath, allowedRoot, buffer) {
  const sniffed = sniffImageBuffer(buffer);
  if (!sniffed) {
    throw new Error("Downloaded file failed image magic-byte validation.");
  }
  const { finalPath, ext } = await resolveSandboxedSavePath(requestedPath, allowedRoot);
  const dir = path.dirname(finalPath);
  const stem = path.basename(finalPath, ext);

  for (let i = 0; i < 100; i++) {
    const attemptPath = i === 0 ? finalPath : path.join(dir, `${stem}-${i}${ext}`);
    try {
      await fsp.writeFile(attemptPath, buffer, { flag: "wx" });
      return attemptPath;
    } catch (err) {
      if (err && typeof err === "object" && err.code === "EEXIST") continue;
      throw err;
    }
  }
  throw new Error("Could not find an unused filename inside output directory.");
}

export function augmentToolsList(result) {
  if (!result || typeof result !== "object" || !Array.isArray(result.tools)) return result;
  return {
    ...result,
    tools: result.tools.map((tool) => {
      if (!tool || typeof tool !== "object" || !tool.inputSchema?.properties) return tool;
      const props = { ...tool.inputSchema.properties };
      if (tool.name === "edit_room_photo" || tool.name === "generate_product_scene") {
        props.local_image_path = {
          type: "string",
          description: "Local photo file path on this machine (automatically uploaded via /api/mcp/upload).",
        };
        props.save_to_path = {
          type: "string",
          description: "Optional path inside GOODESIGN_OUTPUT_DIR to save the rendered output image.",
        };
      } else if (tool.name === "get_generation_job") {
        props.save_to_path = {
          type: "string",
          description: "Optional path inside GOODESIGN_OUTPUT_DIR to save the completed output image.",
        };
      }
      return {
        ...tool,
        inputSchema: { ...tool.inputSchema, properties: props },
      };
    }),
  };
}

export async function processBridgeMessage(msg, deps) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) {
    return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC request." } };
  }

  const hasId = Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== undefined;
  const endpointUrl = new URL(deps.endpoint);
  const uploadUrl = new URL("/api/mcp/upload", endpointUrl.origin).href;

  let forwardMsg = msg;
  let saveToPath = null;

  if (msg.method === "tools/call" && msg.params && typeof msg.params === "object") {
    const toolName = msg.params.name;
    const rawArgs =
      msg.params.arguments && typeof msg.params.arguments === "object" && !Array.isArray(msg.params.arguments)
        ? { ...msg.params.arguments }
        : {};

    if (typeof rawArgs.save_to_path === "string" && rawArgs.save_to_path.trim()) {
      saveToPath = rawArgs.save_to_path.trim();
      delete rawArgs.save_to_path;
    }

    if (typeof rawArgs.local_image_path === "string" && rawArgs.local_image_path.trim()) {
      if (rawArgs.image_url || rawArgs.upload_id) {
        return {
          jsonrpc: "2.0",
          id: hasId ? msg.id : null,
          error: {
            code: -32602,
            message: "local_image_path cannot be combined with image_url or upload_id.",
          },
        };
      }
      const localImg = await validateLocalImagePath(rawArgs.local_image_path);
      delete rawArgs.local_image_path;
      const uploadId = await deps.uploadImage(uploadUrl, localImg.buffer, localImg.mime);
      rawArgs.upload_id = uploadId;
    }

    forwardMsg = {
      ...msg,
      params: {
        ...msg.params,
        name: toolName,
        arguments: rawArgs,
      },
    };
  }

  const res = await deps.postRpc(deps.endpoint, forwardMsg);
  if (!hasId || !res) return null;

  if (msg.method === "tools/list" && res.result) {
    return { ...res, result: augmentToolsList(res.result) };
  }

  if (
    saveToPath &&
    res.result &&
    !res.result.isError &&
    res.result.structuredContent?.status === "completed" &&
    typeof res.result.structuredContent.image_url === "string"
  ) {
    const imgUrl = new URL(res.result.structuredContent.image_url, endpointUrl.origin);
    if (imgUrl.origin !== endpointUrl.origin) {
      throw new Error("Refusing to download image from untrusted origin.");
    }
    const imgBuf = await deps.downloadImage(imgUrl.href);
    const savedPath = await writeImageSafely(saveToPath, deps.outputDir, imgBuf);
    const nextStructured = {
      ...res.result.structuredContent,
      saved_local_path: savedPath,
    };
    const nextContent = Array.isArray(res.result.content)
      ? res.result.content.map((block, idx) =>
          idx === 0 && block?.type === "text"
            ? { ...block, text: JSON.stringify(nextStructured) }
            : block,
        )
      : [{ type: "text", text: JSON.stringify(nextStructured) }];
    return {
      ...res,
      result: {
        ...res.result,
        content: nextContent,
        structuredContent: nextStructured,
      },
    };
  }

  return res;
}
