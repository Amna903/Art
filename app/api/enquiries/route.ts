import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { createClient } from "@supabase/supabase-js";
import { sendPush } from "@/lib/push";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { artworkSlug, artworkTitle, artistName, name, email, phone, message } = body;

    if (!name || !email || !artworkTitle) {
      return NextResponse.json(
        { error: "Name, email, and artwork title are required." },
        { status: 400 }
      );
    }

    // 1. Save to Supabase DB if configured
    let dbError = null;
    if (isSupabaseConfigured()) {
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const client = token
        ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { global: { headers: { Authorization: `Bearer ${token}` } } })
        : supabase;
      const { data: { user } } = token ? await client.auth.getUser(token) : { data: { user: null } };

      const combinedMessage = [
        phone ? `Phone: ${phone}` : null,
        message ?? null,
      ]
        .filter(Boolean)
        .join("\n\n") || null;

      const { error } = await client.from("enquiries").insert({
        artwork_slug: artworkSlug,
        artwork_title: artworkTitle,
        artist_name: artistName ?? null,
        name,
        email,
        message: combinedMessage,
        user_id: user?.id ?? null,
      } as any);

      if (error) {
        console.error("Supabase insert error:", error);
        dbError = error.message;
      }
    }

    // Phone notification to admins (best-effort).
    await sendPush({ admins: true }, {
      title: "New price request",
      body: "{name} asked about {title}.",
      vars: { name: String(name).slice(0, 60), title: String(artworkTitle).slice(0, 80) },
      url: "/admin",
    });

    // 2. Dispatch email to target receiver (nuarte51@gmail.com)
    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || "nuarte51@gmail.com";
    const resendApiKey = process.env.RESEND_API_KEY;

    let emailSent = false;
    let emailNote = "";

    if (resendApiKey) {
      try {
        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || "NUA-ARTE Concierge <onboarding@resend.dev>",
            to: [adminEmail],
            reply_to: email,
            subject: `🎨 Price Inquiry: "${artworkTitle}" — ${name}`,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E6E6E6; border-radius: 8px; overflow: hidden; background-color: #FFFFFF;">
                <div style="background-color: #161616; color: #F0F0EE; padding: 24px 32px; text-align: center;">
                  <h1 style="margin: 0; font-size: 20px; font-weight: 300; letter-spacing: 2px; text-transform: uppercase;">NUA-ARTE COLLECTIVE</h1>
                  <p style="margin: 4px 0 0; font-size: 11px; opacity: 0.7; letter-spacing: 1.5px; text-transform: uppercase;">Private Curatorial Inquiry</p>
                </div>

                <div style="padding: 32px;">
                  <div style="background-color: #FFFFFF; border-left: 4px solid #D7141E; padding: 16px 20px; margin-bottom: 24px;">
                    <span style="font-size: 10px; font-weight: 700; color: #D7141E; letter-spacing: 1px; text-transform: uppercase; display: block; margin-bottom: 4px;">Artwork Information</span>
                    <h2 style="margin: 0 0 4px; font-size: 18px; color: #161616;">${artworkTitle}</h2>
                    ${artistName ? `<p style="margin: 0; font-style: italic; color: #6B6B6B; font-size: 14px;">Artist: ${artistName}</p>` : ''}
                    <p style="margin: 8px 0 0; font-size: 12px; color: #8C8C8C;">Slug: ${artworkSlug}</p>
                  </div>

                  <h3 style="font-size: 14px; font-weight: 600; color: #161616; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 1px;">Collector Details</h3>
                  <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">
                    <tr>
                      <td style="padding: 8px 0; color: #6B6B6B; width: 120px;">Name:</td>
                      <td style="padding: 8px 0; font-weight: 600; color: #161616;">${name}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 0; color: #6B6B6B;">Email:</td>
                      <td style="padding: 8px 0; color: #D7141E;"><a href="mailto:${email}" style="color: #D7141E; text-decoration: none;">${email}</a></td>
                    </tr>
                    ${phone ? `
                    <tr>
                      <td style="padding: 8px 0; color: #6B6B6B;">Phone:</td>
                      <td style="padding: 8px 0; color: #161616;">${phone}</td>
                    </tr>
                    ` : ''}
                  </table>

                  ${message ? `
                  <h3 style="font-size: 14px; font-weight: 600; color: #161616; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 1px;">Collector Note</h3>
                  <div style="background-color: #FFFFFF; border: 1px solid #EDEDED; padding: 16px; border-radius: 4px; font-style: italic; color: #333333; line-height: 1.6; margin-bottom: 24px;">
                    "${message}"
                  </div>
                  ` : ''}

                  <div style="text-align: center; margin-top: 32px;">
                    <a href="mailto:${email}?subject=RE: Price Request for ${encodeURIComponent(artworkTitle)}" style="background-color: #161616; color: #FFFFFF; padding: 12px 24px; text-decoration: none; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; border-radius: 4px; display: inline-block;">
                      Reply to Collector
                    </a>
                  </div>
                </div>

                <div style="background-color: #FFFFFF; border-top: 1px solid #EDEDED; padding: 16px 32px; text-align: center; font-size: 11px; color: #8C8C8C;">
                  Sent from NUA-ARTE Concierge • Target Email: <strong>${adminEmail}</strong>
                </div>
              </div>
            `,
          }),
        });

        if (resendRes.ok) {
          emailSent = true;
        } else {
          const errData = await resendRes.json();
          console.error("Resend API error:", errData);
          emailNote = errData?.message || "Resend email dispatch failed";
        }
      } catch (err: any) {
        console.error("Error sending email via Resend:", err);
        emailNote = err.message;
      }
    } else {
      console.log(`[DEV ENQUIRY NOTIFICATION] To: ${adminEmail} | Artwork: ${artworkTitle} | Collector: ${name} <${email}>`);
      emailNote = "RESEND_API_KEY not configured in .env.local — logged to console.";
    }

    return NextResponse.json({
      success: true,
      recipient: adminEmail,
      emailSent,
      emailNote,
      dbSaved: !dbError,
    });
  } catch (err: any) {
    console.error("Enquiry API error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to submit price request." },
      { status: 500 }
    );
  }
}
