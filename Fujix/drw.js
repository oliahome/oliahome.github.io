// Luồng riêng dựng bản đồ dải sáng, để màn không khựng lúc mở RAW
importScripts("raf.js", "dr.js");
onmessage = async e => {
  const { id, file, img } = e.data; let M = null;
  try { M = await drFromFile(file, img, { maxDim: 1600 }); if (M) drMask(M, img); } catch { }
  postMessage({ id, M }, M ? [M.a.buffer] : []);
};
