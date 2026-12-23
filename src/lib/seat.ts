export type Seat = {
  id: string; row: string; number: number;
  type: "STANDARD" | "VIP" | "SOLO" | "DUO" | "PMR";
};

export function seatPrice(seat: Seat, price: number, vipPrice: number) {
  const base = seat.row === "H" ? vipPrice : price; // le rang H est le balcon VIP
  return seat.type === "DUO" ? base * 2 : base;
}

export function seatLabel(s: Seat) {
  if (s.type === "SOLO") return `${s.row} Solo`;
  if (s.type === "DUO") return `${s.row} Duo`;
  if (s.type === "PMR") return `Fauteuil roulant ${s.number === 0 ? "gauche" : "droite"}`;
  return `${s.row}${s.number}`;
}