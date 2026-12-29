import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { seatLabel } from "@/lib/seat";

/** Normalise une chaîne pour l'encodage WinAnsi des polices PDF standard */
function pdfText(input: string) {
  return input
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/•/g, "·")
    .replace(/œ/g, "oe")
    .replace(/Œ/g, "OE")
    .replace(/[^\x20-\x7e\u00a1-\u00ff]/g, "");
}

function truncate(text: string, maxChars: number) {
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}...` : text;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Non connecté" }, { status: 401 });
  }

  const { id } = await context.params;
  const r = await prisma.reservation.findUnique({
    where: { id },
    include: {
      user: { select: { email: true } },
      screening: { include: { movie: true, room: true } },
      seats: { include: { seat: true } },
    },
  });

  if (!r || (r.userId !== user.id && user.role !== "ADMIN")) {
    return Response.json({ error: "Billet introuvable" }, { status: 404 });
  }

  const ref = `CP-${r.id.slice(-8).toUpperCase()}`;
  const hasVip = r.seats.some((s) => s.seat.row === "H" || s.seat.type === "VIP");
  const dateStr = pdfText(
    r.screening.startsAt.toLocaleDateString("fr-FR", {
      timeZone: "Africa/Abidjan",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
  );
  const timeStr = pdfText(
    r.screening.startsAt.toLocaleTimeString("fr-FR", {
      timeZone: "Africa/Abidjan",
      hour: "2-digit",
      minute: "2-digit",
    }),
  );
  const seatsStr = pdfText(
    r.seats
      .map((s) => seatLabel(s.seat) + (s.seat.row === "H" ? " (VIP)" : ""))
      .join(", "),
  );
  const totalStr = pdfText(`${r.total.toLocaleString("fr-FR")} FCFA`);

  // Génération du QR code PNG (identique à /billet/[id] et reconnu par /admin/scan)
  const qrBuffer = await QRCode.toBuffer(r.id, {
    type: "png",
    margin: 1,
    width: 320,
    color: { dark: "#0B0D12", light: "#FFFFFF" },
  });

  // Création du PDF format billet paysage (600 x 270 pt)
  const doc = await PDFDocument.create();
  doc.setTitle(`Billet CinéPlace ${ref}`);
  doc.setAuthor("CinéPlace Abidjan");

  const W = 600;
  const H = 270;
  const STUB_X = 415;
  const page = doc.addPage([W, H]);

  const fontSans = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.CourierBold);
  const qrImage = await doc.embedPng(qrBuffer);

  // Palette CinéPlace
  const bgDark = rgb(0.043, 0.051, 0.071); // #0B0D12
  const panel = rgb(0.071, 0.082, 0.11); // #12151C
  const stubBg = rgb(0.094, 0.11, 0.145); // #181C25
  const line = rgb(0.173, 0.196, 0.251); // #2C3240
  const primary = rgb(0.851, 0.106, 0.141); // #D91B24
  const gold = rgb(0.831, 0.686, 0.216); // #D4AF37
  const white = rgb(0.953, 0.957, 0.965); // #F3F4F6
  const muted = rgb(0.639, 0.667, 0.722); // #A3AAB8

  // Fond global + carte billet
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: bgDark });
  page.drawRectangle({
    x: 14,
    y: 14,
    width: W - 28,
    height: H - 28,
    color: panel,
    borderColor: line,
    borderWidth: 1,
  });

  // Bandeau rouge en haut
  page.drawRectangle({ x: 14, y: H - 20, width: W - 28, height: 6, color: primary });

  // Zone souche QR à droite
  page.drawRectangle({
    x: STUB_X,
    y: 15,
    width: W - 14 - STUB_X - 1,
    height: H - 35,
    color: stubBg,
  });

  // Ligne pointillée de découpe + encoches haut/bas
  for (let y = 26; y < H - 26; y += 9) {
    page.drawRectangle({ x: STUB_X - 0.5, y, width: 1, height: 4.5, color: line });
  }
  page.drawCircle({ x: STUB_X, y: 14, size: 9, color: bgDark });
  page.drawCircle({ x: STUB_X, y: H - 14, size: 9, color: bgDark });

  // Marque CinéPlace + badge confirmé
  page.drawRectangle({ x: 34, y: H - 56, width: 22, height: 22, color: primary });
  page.drawText("CP", { x: 38.5, y: H - 49, size: 9.5, font: fontBold, color: white });
  page.drawText("CINEPLACE ABIDJAN", {
    x: 64,
    y: H - 49,
    size: 11,
    font: fontBold,
    color: white,
  });

  const badgeText = hasVip ? "BILLET VIP CONFIRME" : "BILLET CONFIRME";
  const badgeW = hasVip ? 116 : 96;
  page.drawRectangle({
    x: STUB_X - badgeW - 18,
    y: H - 55,
    width: badgeW,
    height: 19,
    color: hasVip ? rgb(0.2, 0.157, 0.024) : rgb(0.125, 0.145, 0.192),
    borderColor: hasVip ? gold : line,
    borderWidth: 0.8,
  });
  page.drawText(badgeText, {
    x: STUB_X - badgeW - 10,
    y: H - 48.5,
    size: 7.5,
    font: fontBold,
    color: hasVip ? gold : white,
  });

  // Titre du film
  const titleClean = pdfText(r.screening.movie.title);
  const titleSize = titleClean.length > 28 ? 16 : 20;
  page.drawText(truncate(titleClean, 38), {
    x: 34,
    y: H - 92,
    size: titleSize,
    font: fontBold,
    color: white,
  });

  // Séparateur horizontal
  page.drawRectangle({ x: 34, y: H - 106, width: STUB_X - 52, height: 0.8, color: line });

  // Grille 2x2 des infos
  const col1 = 34;
  const col2 = 228;
  const row1 = H - 130;
  const row2 = H - 178;

  page.drawText("DATE & HEURE", { x: col1, y: row1, size: 7.5, font: fontBold, color: muted });
  page.drawText(`${dateStr} · ${timeStr}`, {
    x: col1,
    y: row1 - 15,
    size: 10.5,
    font: fontMono,
    color: white,
  });

  page.drawText("SALLE", { x: col2, y: row1, size: 7.5, font: fontBold, color: muted });
  page.drawText(pdfText(r.screening.room.name), {
    x: col2,
    y: row1 - 15,
    size: 10.5,
    font: fontMono,
    color: white,
  });

  page.drawText("PLACES", { x: col1, y: row2, size: 7.5, font: fontBold, color: muted });
  page.drawText(truncate(seatsStr, 28), {
    x: col1,
    y: row2 - 15,
    size: 10.5,
    font: fontMono,
    color: hasVip ? gold : white,
  });

  page.drawText("TOTAL PAYE", { x: col2, y: row2, size: 7.5, font: fontBold, color: muted });
  page.drawText(totalStr, {
    x: col2,
    y: row2 - 15,
    size: 11,
    font: fontMono,
    color: white,
  });

  // Pied de billet : titulaire
  page.drawRectangle({ x: 34, y: 54, width: STUB_X - 52, height: 0.8, color: line });
  page.drawText(`Titulaire : ${pdfText(r.user.email)}`, {
    x: 34,
    y: 36,
    size: 8.5,
    font: fontSans,
    color: muted,
  });
  page.drawText("Presentez ce QR code au guichet", {
    x: 34,
    y: 23,
    size: 7.5,
    font: fontSans,
    color: muted,
  });

  // Zone QR code droite
  const qrSize = 122;
  const qrX = STUB_X + (W - 14 - STUB_X - qrSize) / 2;
  const qrY = 82;

  page.drawRectangle({
    x: qrX - 8,
    y: qrY - 8,
    width: qrSize + 16,
    height: qrSize + 16,
    color: rgb(1, 1, 1),
  });
  page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });

  const refWidth = fontMono.widthOfTextAtSize(ref, 10);
  page.drawText(ref, {
    x: STUB_X + (W - 14 - STUB_X - refWidth) / 2,
    y: 52,
    size: 10,
    font: fontMono,
    color: white,
  });

  const subLabel = "SCAN CONTROLE";
  const subW = fontBold.widthOfTextAtSize(subLabel, 7);
  page.drawText(subLabel, {
    x: STUB_X + (W - 14 - STUB_X - subW) / 2,
    y: 36,
    size: 7,
    font: fontBold,
    color: muted,
  });

  const bytes = await doc.save();

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="billet-${ref}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
