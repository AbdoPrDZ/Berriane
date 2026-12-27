import { useState } from "react";
import { PHOTO_LIMITS } from "../../data/contribution.ts";
import { useAllTexts } from "../../store/texts.ts";
import { Trouble } from "../kit/tasks.tsx";
import { FileField } from "./FileField.tsx";
import { shrink } from "./shrink.ts";

export interface Photo {
  name: string;
  file: Blob;
  /** For showing it. */
  url: string;
}

export function Photos({
  photos,
  onChange,
}: {
  photos: readonly Photo[];
  onChange: (change: (old: readonly Photo[]) => readonly Photo[]) => void;
}) {
  const words = useAllTexts().contribute;
  const [left, setLeft] = useState(0);
  const [unread, setUnread] = useState<string[]>([]);
  const [tooMany, setTooMany] = useState(false);
  const add = async (files: File[]) => {
    const room = PHOTO_LIMITS.count - photos.length;
    const taken = files.slice(0, room);
    setTooMany(files.length > room);
    const bad: string[] = [];
    // One after the other: a telephone has little room for many large pictures at once.
    for (const [i, one] of taken.entries()) {
      setLeft(taken.length - i);
      try {
        const file = await shrink(one);
        const photo = { name: one.name, file, url: URL.createObjectURL(file) };
        onChange((old) => [...old, photo]);
      } catch (error) {
        console.warn(error);
        bad.push(one.name);
      }
    }
    setUnread(bad);
    setLeft(0);
  };
  const remove = (photo: Photo) => {
    URL.revokeObjectURL(photo.url);
    setTooMany(false);
    onChange((old) => old.filter((one) => one !== photo));
  };
  const troubles = [
    unread.length > 0 && words.cannotRead.replace("{names}", unread.join(", ")),
    tooMany && words.tooMany.replace("{n}", String(PHOTO_LIMITS.count)),
  ].filter(Boolean);
  return (
    <>
      <p>{words.photosNote.replace("{n}", String(PHOTO_LIMITS.count))}</p>
      <p className="my-3 rounded-field border-s-4 border-brick bg-sand px-4 py-2.5">
        {words.notSend}
      </p>
      <FileField
        label={words.choosePhotos}
        accept="image/jpeg,image/png,image/webp"
        multiple
        busy={left > 0}
        disabled={photos.length >= PHOTO_LIMITS.count}
        onFiles={(files) => void add(files)}
      />
      <Trouble text={troubles.join(" ") || undefined} />
      {photos.length + left > 0 && (
        <ul className="thumbs mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((photo) => (
            <li key={photo.url} className="relative animate-rise">
              <img
                src={photo.url}
                alt={photo.name}
                className="aspect-4/3 w-full rounded-field object-cover shadow-card"
              />
              <button
                type="button"
                aria-label={words.remove.replace("{name}", photo.name)}
                onClick={() => remove(photo)}
                className="absolute end-1.5 top-1.5 grid size-10 place-items-center rounded-full bg-paper/95 text-xl leading-none shadow-card transition hover:bg-alarm hover:text-white"
              >
                ×
              </button>
            </li>
          ))}
          {Array.from({ length: left }, (_, i) => (
            <li
              key={i}
              className="aspect-4/3 animate-shine rounded-field bg-[linear-gradient(100deg,transparent_35%,rgb(255_255_255/0.75)_50%,transparent_65%)] bg-[length:200%_100%] bg-ink/9"
            />
          ))}
        </ul>
      )}
    </>
  );
}
