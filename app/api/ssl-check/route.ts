import tls from "tls";
import { NextRequest, NextResponse } from "next/server";
import { assertSafePublicHostname } from "@/lib/ssrf-guard";

export const runtime = "nodejs";

function grade(daysLeft: number, bits: number, protocol: string | null): string {
  if (daysLeft < 0)    return "F";
  if (daysLeft < 7)    return "D";
  const tlsOk  = protocol === "TLSv1.3";
  const tlsGood= protocol === "TLSv1.2";
  const keyOk  = bits >= 2048;
  if (tlsOk  && keyOk && daysLeft > 30) return "A+";
  if (tlsOk  && keyOk)                  return "A";
  if (tlsGood && keyOk && daysLeft > 30) return "B";
  if (tlsGood && keyOk)                  return "B-";
  if (tlsGood)                           return "C";
  return "D";
}

export async function GET(req: NextRequest) {
  const domain = new URL(req.url).searchParams.get("domain")?.trim().replace(/^https?:\/\//i, "").split("/")[0];

  if (!domain) {
    return NextResponse.json({ error: "Domain is required" }, { status: 400 });
  }

  const safeDomain = await assertSafePublicHostname(domain.split(":")[0]);
  if (!safeDomain) {
    return NextResponse.json(
      { error: "Please enter a valid public domain name (private/internal hosts are blocked)." },
      { status: 400 }
    );
  }

  return new Promise<NextResponse>((resolve) => {
    let settled = false;
    const finish = (res: NextResponse) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };
    const socket = tls.connect(
      { host: safeDomain, port: 443, servername: safeDomain, rejectUnauthorized: false, timeout: 12000 },
      () => {
        try {
          const cert     = socket.getPeerCertificate(true);
          const protocol = socket.getProtocol() ?? null;
          const cipher   = socket.getCipher();
          socket.end();

          if (!cert || !Object.keys(cert).length) {
            finish(NextResponse.json({ error: "No certificate returned by server" }, { status: 400 }));
            return;
          }

          const validTo   = new Date(cert.valid_to);
          const validFrom = new Date(cert.valid_from);
          const now       = new Date();
          const daysLeft  = Math.floor((validTo.getTime() - now.getTime()) / 86_400_000);
          const totalDays = Math.floor((validTo.getTime() - validFrom.getTime()) / 86_400_000);
          const elapsed   = Math.floor((now.getTime() - validFrom.getTime()) / 86_400_000);
          const pctUsed   = totalDays > 0 ? Math.round((elapsed / totalDays) * 100) : 0;
          const bits      = (cert as any).bits ?? 0;

          finish(NextResponse.json({
            domain,
            grade:       grade(daysLeft, bits, protocol),
            valid:       daysLeft >= 0,
            daysLeft,
            pctUsed,
            validFrom:   cert.valid_from,
            validTo:     cert.valid_to,
            subject:     cert.subject,
            issuer:      cert.issuer,
            serialNumber:cert.serialNumber,
            fingerprint: cert.fingerprint,
            fingerprint256: (cert as any).fingerprint256 ?? "",
            bits,
            subjectAltName: (cert as any).subjectaltname ?? "",
            protocol,
            cipherName:  cipher?.name ?? "",
            cipherVersion: cipher?.version ?? "",
            selfSigned:  cert.subject?.CN === cert.issuer?.CN,
          }));
        } catch (err) {
          console.error("[ssl-check] cert parse failed:", err);
          socket.destroy();
          finish(NextResponse.json({ error: "Could not parse SSL certificate for this host." }, { status: 500 }));
        }
      }
    );
    socket.on("error", (e) => {
      console.warn("[ssl-check] TLS connect error:", e.message);
      socket.destroy();
      finish(NextResponse.json({ error: "Could not establish TLS connection on port 443." }, { status: 400 }));
    });
    socket.on("timeout", () => {
      socket.destroy();
      finish(NextResponse.json({ error: "Connection timed out" }, { status: 408 }));
    });
  });
}
