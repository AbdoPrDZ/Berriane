// Writes the boards into one picture, with the letters of the page.

import type { Board, Page } from "./board.ts";
import { sizeOf } from "./board.ts";

/** Points of the picture for each metre of a board. What is read from close by gets more. */
const FINE: Record<Page["kind"], number> = { way: 260, road: 400, name: 190, own: 620 };
/** Points between two boards, so that they do not run into each other when they are seen from far away. */
const GAP = 16;

const TEXT = '"Plex", "Segoe UI", Tahoma, sans-serif';
const TITLE = '"Kufi", "Plex", "Segoe UI", Tahoma, sans-serif';

/** A part of the picture, in shares of it, from the lower left. */
export interface Part {
  x: number;
  y: number;
  wide: number;
  high: number;
}

type Paper = CanvasRenderingContext2D;
interface Room {
  x: number;
  y: number;
  wide: number;
  high: number;
}

/** Waits for the letters. Without them those of the computer are used. */
const letters = () =>
  Promise.all(
    [`600 40px ${TEXT}`, `400 40px ${TEXT}`, `600 40px ${TITLE}`].map((font) =>
      document.fonts.load(font, "بريان Berriane").catch(() => []),
    ),
  );

export async function writeBoards(boards: readonly Board[]) {
  await letters();
  const sizes = boards.map((board) =>
    sizeOf(board).map((metres) => Math.round(metres * FINE[board.page.kind])),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(...sizes.map(([wide]) => wide!)) + GAP;
  canvas.height = sizes.reduce((sum, [, high]) => sum + high! + GAP, 0);
  const to = canvas.getContext("2d")!;
  let y = GAP / 2;
  const parts = boards.map(({ page }, i): Part => {
    const [wide, high] = sizes[i] as [number, number];
    const room = { x: GAP / 2, y, wide, high };
    to.save();
    write(to, page, room);
    to.restore();
    y += high + GAP;
    return {
      x: room.x / canvas.width,
      y: 1 - (room.y + high) / canvas.height,
      wide: wide / canvas.width,
      high: high / canvas.height,
    };
  });
  return { canvas, parts };
}

interface Line {
  /** Where its middle or its end is, as shares of the board from the upper left. */
  x: number;
  y: number;
  /** Height of the letters, as a share of the height of the board. */
  size: number;
  /** The room it has, as a share of the width. Longer lines are pressed together. */
  most: number;
  font?: string;
  weight?: number;
  align?: CanvasTextAlign;
}

function line(to: Paper, room: Room, text: string, one: Line) {
  const { x, y, size, most, font = TEXT, weight = 600, align = "center" } = one;
  to.font = `${weight} ${size * room.high}px ${font}`;
  to.textAlign = align;
  to.textBaseline = "alphabetic";
  to.direction = /[؀-ۿ]/.test(text) ? "rtl" : "ltr";
  to.fillText(text, room.x + x * room.wide, room.y + y * room.high, most * room.wide);
}

/** Fills the board and a little more, so that no other colour runs in at its edge. */
function ground(to: Paper, { x, y, wide, high }: Room, paint: string) {
  to.fillStyle = paint;
  to.fillRect(x - GAP / 2, y - GAP / 2, wide + GAP, high + GAP);
}

function write(to: Paper, page: Page, room: Room) {
  if (page.kind === "way") writeWay(to, page, room);
  else if (page.kind === "own") writeOwn(to, page, room);
  else if (page.kind === "road") {
    ground(to, room, "#f4f2ee");
    to.fillStyle = "#c21f24";
    const edge = room.high * 0.07;
    to.fillRect(room.x + edge, room.y + edge, room.wide - 2 * edge, room.high - 2 * edge);
    to.fillStyle = "#fff";
    line(to, room, page.text, { x: 0.5, y: 0.78, size: 0.76, most: 0.86 });
  } else {
    ground(to, room, "#2a2421");
    to.fillStyle = "#d8b25c";
    line(to, room, page.text, { x: 0.5, y: 0.74, size: 0.78, most: 0.94, font: TITLE });
  }
}

/** Black letters on white, with a black edge. */
function writeWay(to: Paper, page: Extract<Page, { kind: "way" }>, room: Room) {
  const { x, y, wide, high } = room;
  ground(to, room, "#17181a");
  const edge = high * 0.055;
  const tip = 0.23 * wide;
  const left = page.to === "left";
  const at = (from: number) => (left ? x + from : x + wide - from);
  to.fillStyle = "#eceeee";
  to.beginPath();
  to.moveTo(at(tip), y + edge);
  to.lineTo(at(wide - edge), y + edge);
  to.lineTo(at(wide - edge), y + high - edge);
  to.lineTo(at(tip), y + high - edge);
  to.lineTo(at(edge * 2), y + high / 2);
  to.fill();
  to.fillStyle = "#17181a";
  const side = (share: number) => (left ? share : 1 - share);
  line(to, room, page.arabic, { x: side(0.66), y: 0.44, size: 0.43, most: 0.56 });
  line(to, room, page.latin, { x: side(0.66), y: 0.875, size: 0.38, most: 0.6 });
  line(to, room, String(page.km), { x: side(0.24), y: 0.64, size: 0.42, most: 0.2 });
}

/** A board of this project: names on top, and below what there is to know about the place. */
function writeOwn(to: Paper, { name, says }: Extract<Page, { kind: "own" }>, room: Room) {
  const { x, y, wide, high } = room;
  ground(to, room, "#fbf5ea");
  to.fillStyle = "#9a4526";
  to.fillRect(x, y, wide, high * 0.045);
  to.fillRect(x + wide * 0.06, y + high * 0.485, wide * 0.88, high * 0.006);
  to.fillStyle = "#33261a";
  line(to, room, name.ar, {
    x: 0.94,
    y: 0.25,
    size: 0.18,
    most: 0.88,
    align: "right",
    font: TITLE,
  });
  const names = `${name.fr}  ·  ${name.en}`;
  line(to, room, names, { x: 0.06, y: 0.405, size: 0.07, most: 0.88, align: "left" });
  line(to, room, says.ar, { x: 0.94, y: 0.615, size: 0.074, most: 0.88, align: "right" });
  line(to, room, says.fr, {
    x: 0.06,
    y: 0.76,
    size: 0.062,
    most: 0.88,
    weight: 400,
    align: "left",
  });
  line(to, room, says.en, {
    x: 0.06,
    y: 0.885,
    size: 0.062,
    most: 0.88,
    weight: 400,
    align: "left",
  });
}
