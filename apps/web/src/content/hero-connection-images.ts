// Editorial photographs for the redesigned homepage (THE CONNECTION / Concept 2 Studio),
// credited in ./images/CREDITS.md (manifest of Guard G4, 18 §5). Next.js <Image> serves
// optimized AVIF/WebP variants automatically from these static local imports.
import type { StaticImageData } from "next/image";
import type { ImageFocus, LandingImage } from "@/content/landing-content";
import imgConn01 from "./images/img-conn-01.jpg";
import imgConn02 from "./images/img-conn-02.jpg";
import imgConn03 from "./images/img-conn-03.jpg";
import imgConn04 from "./images/img-conn-04.jpg";
import imgConn05 from "./images/img-conn-05.jpg";
import imgConn06 from "./images/img-conn-06.jpg";
import imgConn07 from "./images/img-conn-07.jpg";
import imgConn08 from "./images/img-conn-08.jpg";

type ConnectionPhoto = { src: StaticImageData; focus: ImageFocus };

const CONNECTION_PHOTOS = {
  creatorEditorial: { src: imgConn01, focus: "45% center" },
  brandPerfume: { src: imgConn02, focus: "70% center" },
  creatorFilming: { src: imgConn03, focus: "35% center" },
  creatorSport: { src: imgConn04, focus: "center 35%" },
  brandSkincare: { src: imgConn05, focus: "center" },
  brandFood: { src: imgConn06, focus: "center" },
  creatorTravel: { src: imgConn07, focus: "55% center" },
  creatorPortraitAlt: { src: imgConn08, focus: "center 35%" },
} as const satisfies Record<string, ConnectionPhoto>;

export type ConnectionPhotoId = keyof typeof CONNECTION_PHOTOS;

/** A curated editorial photo with its alternative text; empty (the default) when decorative. */
export function connectionPhoto(id: ConnectionPhotoId, alt = ""): LandingImage {
  return { ...CONNECTION_PHOTOS[id], alt };
}
