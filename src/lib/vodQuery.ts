import type { Prisma } from "@prisma/client";

export const VOD_CARD_SELECT = {
  vodId: true,
  vodName: true,
  vodSub: true,
  vodPic: true,
  vodPicThumb: true,
  vodRemarks: true,
  vodSerial: true,
  vodScore: true,
  vodYear: true,
  vodClass: true,
  vodActor: true,
} satisfies Prisma.VodSelect;

export const VOD_CARD_PLAY_SELECT = VOD_CARD_SELECT;

export const VOD_BANNER_SELECT = {
  ...VOD_CARD_SELECT,
  vodPicSlide: true,
} satisfies Prisma.VodSelect;

export const VOD_RANK_SELECT = {
  vodId: true,
  vodName: true,
  typeId: true,
} satisfies Prisma.VodSelect;

export const VOD_TOP_SELECT = {
  vodId: true,
  vodName: true,
} satisfies Prisma.VodSelect;

export function vodCardSelect(playlink?: number | null) {
  void playlink;
  return VOD_CARD_SELECT;
}

/** Trim long metadata strings on card DTOs passed to Client Components to shrink RSC payloads. */
export function slimVodCard<
  T extends {
    vodId: number;
    vodName: string;
    vodSub?: string | null;
    vodPic?: string | null;
    vodPicThumb?: string | null;
    vodRemarks?: string | null;
    vodSerial?: string | null;
    vodScore?: number | null;
    vodYear?: string | null;
    vodClass?: string | null;
    vodActor?: string | null;
  },
>(v: T) {
  return {
    vodId: v.vodId,
    vodName: v.vodName,
    vodSub: v.vodSub ? v.vodSub.slice(0, 40) : "",
    vodPic: v.vodPic || "",
    vodPicThumb: v.vodPicThumb || "",
    vodRemarks: v.vodRemarks || "",
    vodSerial: v.vodSerial || "",
    vodScore: v.vodScore ?? 0,
    vodYear: v.vodYear || "",
    vodClass: v.vodClass ? v.vodClass.slice(0, 24) : "",
    vodActor: !v.vodSub && v.vodActor ? v.vodActor.slice(0, 48) : "",
  };
}

export function typeVodWhere(typeId: number, hasChildren: boolean, extra?: Prisma.VodWhereInput): Prisma.VodWhereInput {
  return {
    vodStatus: 1,
    ...(hasChildren ? { typeId1: typeId } : { typeId }),
    ...extra,
  };
}