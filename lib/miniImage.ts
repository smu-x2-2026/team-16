"use client";
/** 작은 창에 쓸 그림을 준비한다(줄이기, 배경이 있는지 알아보기). 계산은 lib/mini.ts에 있다. */
import { BIG } from "./big";
import { fitWithin, looksCutout, MINI } from "./mini";
import type { MiniSettings, MiniSticker } from "./types";

function alphaOf(ctx: CanvasRenderingContext2D, width: number, height: number): Uint8ClampedArray {
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const out = new Uint8ClampedArray(width * height);
  for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4 + 3];
  return out;
}

function draw(source: CanvasImageSource, width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, width, height);
  return { canvas: c, ctx };
}

/**
 * 그림을 maxPx 안으로 줄여서 글자(data URL)로 바꾼다. 저장 공간(보통 5MB)을 넘지 않게 maxBytes보다 크면 더 줄인다.
 * 투명한 곳이 있는 그림은 투명함을 지키고, 사진은 용량이 작은 JPEG로 저장한다.
 */
function encode(img: ImageBitmap, maxPx: number, maxBytes: number) {
  let max = maxPx;
  for (;;) {
    const size = fitWithin(img.width, img.height, max);
    const { canvas, ctx } = draw(img, size.width, size.height);
    const cutout = looksCutout(alphaOf(ctx, size.width, size.height));
    let image = cutout ? canvas.toDataURL("image/webp", 0.92) : canvas.toDataURL("image/jpeg", 0.86);
    // webp를 못 만드는 브라우저는 png로 돌려준다. 그대로 써도 된다.
    if (cutout && !/^data:image\/(webp|png)/.test(image)) image = canvas.toDataURL("image/png");
    if (image.length <= maxBytes || max <= 160) return { image, cutout, ratio: size.width / size.height };
    max = Math.round(max * 0.8);
  }
}

/** 큰 화면의 캐릭터 그림. 작은 창의 그림과는 따로다. */
export async function prepareHeaderSticker(file: File): Promise<string> {
  return encode(await createImageBitmap(file), BIG.character.imagePx, MINI.sticker.maxBytes).image;
}

/** 큰 화면의 배경 그림. 화면을 가득 채우므로 크게 두되, 저장 공간을 아끼려고 용량을 정해 둔다. */
export async function prepareBackground(file: File): Promise<string> {
  return encode(await createImageBitmap(file), BIG.background.imageMaxPx, BIG.background.imageMaxBytes).image;
}

/** 작은 창의 캐릭터 그림. 배경이 있는지도 함께 알아본다. */
export async function prepareMiniPicture(file: File): Promise<Pick<MiniSettings, "image" | "kind">> {
  const big = encode(await createImageBitmap(file), MINI.imageMaxPx, MINI.imageMaxBytes);
  return { image: big.image, kind: big.cutout ? "cutout" : "photo" };
}

/** 소품 그림: 작게 줄여서 저장한다 */
export async function prepareSticker(file: File): Promise<Pick<MiniSticker, "image" | "ratio">> {
  const { image, ratio } = encode(await createImageBitmap(file), MINI.sticker.maxPx, MINI.sticker.maxBytes);
  return { image, ratio };
}

/** 화면에 그려진 크기 그대로의 불투명도 지도. 빈 곳 클릭을 뒤로 넘길 때 쓴다. */
export async function alphaMap(src: string, width: number, height: number): Promise<Uint8ClampedArray | null> {
  if (width < 1 || height < 1) return null;
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    return alphaOf(draw(img, width, height).ctx, width, height);
  } catch {
    return null;
  }
}
