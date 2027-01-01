export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }
    if (request.method === "POST") {
      try {
        const formData = await request.formData();
        const file = formData.get("file");
        if (!file) {
          return Response.json({ error: "No file provided" }, { status: 400 });
        }
        const ext = (file.name?.split(".").pop() || "jpg").replace(/[^a-z0-9]/gi, "");
        const key = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
        await env.R2_BUCKET.put(key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type || "image/jpeg" },
        });
        const publicDomain = (env.PUBLIC_R2_DOMAIN || "https://r2.dev").replace(/\/+$/, "");
        return Response.json(
          { url: `${publicDomain}/${key}` },
          { headers: { "Access-Control-Allow-Origin": "*" } }
        );
      } catch (err) {
        return Response.json(
          { error: err.message },
          { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
    }
    return new Response("Ozara R2 Uploader Ready", { status: 200 });
  },
};
