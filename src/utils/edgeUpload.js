// EdgeOne Edge Functions limit incoming request bodies to 1 MB.
// Preserve multipart boundaries and the application's existing chunk protocol.
export const edgeOne = !!document.querySelector('meta[name="edgeone-pages"]');
const partSize = 768 * 1024;

export async function postUpload(axios, options) {
  if (!edgeOne) return axios(options);
  const bytes = ['file', 'preview240', 'preview800', 'preview1600']
    .reduce((sum, key) => sum + (options.data.get(key)?.size || 0), 0);
  if (bytes < partSize) return axios(options);
  const request = new Response(options.data);
  const type = request.headers.get('content-type');
  const body = await request.blob();
  const id = Date.now() + crypto.randomUUID().replaceAll('-', '').slice(0, 23);
  const count = Math.ceil(body.size / partSize);
  let result;
  for (let i = 0; i < count; i++) {
    result = await axios({
      ...options,
      headers: { 'Content-Type': 'application/octet-stream', 'X-Gallery-Part': [id, i, count].join('/'),
        'X-Gallery-Type': type },
      data: body.slice(i * partSize, (i + 1) * partSize),
      onUploadProgress: ({ loaded }) => options.onUploadProgress?.({
        loaded: Math.min(i * partSize + loaded, body.size), total: body.size
      })
    });
  }
  return result;
}
