import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const isbn = url.searchParams.get("isbn");

    if (!isbn) {
      return new Response(
        JSON.stringify({ error: "ISBN parameter required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const cleanIsbn = isbn.replace(/[-\s]/g, "");

    const res = await fetch(
      `https://openlibrary.org/search.json?isbn=${encodeURIComponent(cleanIsbn)}&limit=1`,
      { headers: { "User-Agent": "PedagoTrok/1.0" } }
    );

    const data = await res.json();
    const doc = data.docs?.[0];

    if (!doc) {
      return new Response(
        JSON.stringify({}),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build cover URL from cover_id or ISBN
    let coverUrl = "";
    if (doc.cover_i) {
      coverUrl = `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`;
    } else {
      // Try ISBN-based cover lookup
      const coverRes = await fetch(
        `https://covers.openlibrary.org/b/isbn/${cleanIsbn}-M.jpg`,
        { method: "HEAD", headers: { "User-Agent": "PedagoTrok/1.0" } }
      );
      if (coverRes.ok) {
        coverUrl = `https://covers.openlibrary.org/b/isbn/${cleanIsbn}-M.jpg`;
      }
    }

    return new Response(
      JSON.stringify({
        title: doc.title || "",
        author: doc.author_name?.[0] || "",
        coverUrl,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Search failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
