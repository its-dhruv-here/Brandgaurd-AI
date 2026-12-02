import React from "react";
import { Icon } from "./ui";

export const SAMPLE_PHOTOS = [
  {
    niche: "Travel", title: "Lakeside boathouse", path: "demo-lake.webp",
    caption: "A quiet morning by the lake, with mountains on every side. Where would you go for a weekend outdoors?\n\n#LakeLife #GetOutside",
  },
  {
    niche: "Food", title: "Margherita pizza", path: "sample-photos/food.webp",
    caption: "Pizza night with tomatoes, mozzarella, and basil. What topping would you add? #PizzaNight",
  },
  {
    niche: "Fashion", title: "Clothing rack", path: "sample-photos/fashion.webp",
    caption: "A rack full of layers and textures. Which piece would you reach for first? #StyleEdit",
  },
  {
    niche: "Fitness", title: "Runner on a track", path: "sample-photos/fitness.webp",
    caption: "One lap at a time. What are you training for? #TrackDay",
  },
  {
    niche: "Technology", title: "Coding desk", path: "sample-photos/technology.webp",
    caption: "A desk set up for a coding session. What’s the one tool you always keep nearby? #DeskSetup",
  },
  {
    niche: "Beauty", title: "Skincare products", path: "sample-photos/beauty.webp",
    caption: "A few essentials for a simple skincare routine. Which step comes first for you? #Skincare",
  },
  {
    niche: "Pets", title: "Golden retriever", path: "sample-photos/pets.webp",
    caption: "A friendly face for your feed. What’s your dog’s favorite way to spend the day? #DogLife",
  },
  {
    niche: "Home decor", title: "Sunlit living room", path: "sample-photos/home.webp",
    caption: "A cozy corner for a slow afternoon. How would you decorate it? #HomeDetails",
  },
  {
    niche: "Education", title: "Notebook and pens", path: "sample-photos/education.webp",
    caption: "A fresh page and a little focus. What are you learning this week? #StudySession",
  },
  {
    niche: "Automotive", title: "Classic green car", path: "sample-photos/automotive.webp",
    caption: "Classic lines and a little road-trip inspiration. Where would you take it? #ClassicCars",
  },
  {
    niche: "Outdoors", title: "Mossy forest trail", path: "sample-photos/outdoors.webp",
    caption: "A mossy trail and a reason to slow down. What hike is next on your list? #GetOutside",
  },
  {
    niche: "Products", title: "Ceramic mug", path: "sample-photos/product.webp",
    caption: "A ceramic mug for slow mornings. What would you pour first? #EverydayGoods",
  },
].map(({ title, path, ...details }) => ({
  ...details,
  title,
  name: `${title}.webp`,
  type: "image/webp",
  url: `${import.meta.env.BASE_URL}${path}`,
}));

export default function SampleGallery({ dialogRef, selectedUrl, onSelect }) {
  return (
    <dialog className="help-dialog sample-dialog" ref={dialogRef} aria-labelledby="sample-title">
      <header className="sample-dialog-heading">
        <h2 id="sample-title">Sample photos</h2>
        <form method="dialog">
          <button className="icon-button dialog-close" type="submit" aria-label="Close sample photos" autoFocus>
            <Icon name="close" />
          </button>
        </form>
      </header>
      <ul className="sample-gallery">
        {SAMPLE_PHOTOS.map((photo) => (
          <li key={photo.url}>
            <button type="button" className="sample-photo" aria-pressed={selectedUrl === photo.url}
              onClick={() => {
                dialogRef.current.close();
                onSelect(photo);
              }}>
              <img src={photo.url} alt="" loading="lazy" decoding="async" />
              {selectedUrl === photo.url && <span className="sample-photo-selection"><Icon name="check" size={14} /></span>}
              <span className="sample-photo-label">
                <span>{photo.niche}</span>
                <strong>{photo.title}</strong>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
