const gallery = document.querySelector(".gallery");
const films = document.querySelector(".film-list");
const filters = document.querySelector(".filters");
const viewer = document.querySelector(".viewer");
const stage = viewer.querySelector(".stage");
const title = viewer.querySelector("#viewer-title");
const credit = viewer.querySelector(".source a");
const original = viewer.querySelector("[data-original]");
const previous = viewer.querySelector('[data-step="-1"]');
const next = viewer.querySelector('[data-step="1"]');
const closeButton = viewer.querySelector("[data-close]");
let collection = album.photos;
let position = 0;

const music = document.querySelector("#music");
const musicButton = document.querySelector("[data-music]");
const memorialFilm = document.querySelector("#memorial-film");
const filmPlay = document.querySelector(".film-play");
let musicEnabled = true;
music.volume = 0.28;
musicButton.hidden = false;

function updateMusicButton() {
  musicButton.toggleAttribute("data-playing", !music.paused);
  const label = !music.paused ? "关闭音乐" : music.error ? "重试播放" : "播放音乐";
  musicButton.setAttribute("aria-label", label);
  musicButton.title = label;
}

function syncMusic() {
  document.removeEventListener("click", retryMusic);
  const filmPlaying = !memorialFilm.paused && !memorialFilm.ended;
  if (!musicEnabled || document.hidden || filmPlaying || stage.querySelector("video")) {
    music.autoplay = false;
    music.pause();
  } else if (music.paused) {
    music.play().catch(error => {
      if (error.name === "NotAllowedError" && musicEnabled) {
        document.addEventListener("click", retryMusic);
      }
      updateMusicButton();
    });
  }
  updateMusicButton();
}

function retryMusic(event) {
  if (!event.target.closest("[data-music], a[target='_blank'], video")) syncMusic();
}

musicButton.addEventListener("click", () => {
  musicEnabled = music.paused;
  if (music.error) music.load();
  syncMusic();
});
for (const type of ["playing", "pause", "error"]) music.addEventListener(type, updateMusicButton);
memorialFilm.controls = false;
filmPlay.hidden = false;
filmPlay.addEventListener("click", () => {
  filmPlay.hidden = true;
  memorialFilm.controls = true;
  memorialFilm.focus({ preventScroll: true });
  memorialFilm.play().catch(syncMusic);
});
for (const type of ["play", "pause", "ended"]) memorialFilm.addEventListener(type, syncMusic);
memorialFilm.addEventListener("error", () => {
  document.querySelector(".film-error").hidden = false;
  syncMusic();
});
document.addEventListener("visibilitychange", syncMusic);
syncMusic();

function clearStage() {
  const video = stage.querySelector("video");
  if (video) {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
  stage.replaceChildren();
}

function display(index) {
  clearStage();
  position = (index + collection.length) % collection.length;
  const item = collection[position];
  const isVideo = Boolean(item.duration);
  title.textContent = `${item.title} · ${position + 1}/${collection.length}`;
  original.href = item.file;
  original.textContent = isVideo ? "打开视频" : "打开原图";
  credit.href = item.source;
  credit.textContent = `来源 · ${item.credit}`;
  previous.textContent = isVideo ? "上一段" : "上一张";
  next.textContent = isVideo ? "下一段" : "下一张";

  const media = document.createElement(isVideo ? "video" : "img");
  if (isVideo) {
    media.addEventListener("loadedmetadata", () => {
      media.classList.toggle("portrait", media.videoHeight >= media.videoWidth);
    });
    media.controls = true;
    media.playsInline = true;
    media.poster = item.thumb;
    media.setAttribute("aria-label", item.title);
  } else {
    media.alt = item.title;
  }
  media.addEventListener("error", () => {
    if (!stage.contains(media)) return;
    const message = document.createElement("p");
    message.textContent = "文件加载失败，请检查相册文件或打开下方来源。";
    stage.replaceChildren(message);
  });
  stage.append(media);
  media.src = item.file;
  if (isVideo) {
    syncMusic();
    // Browser autoplay settings may require a second tap on the native controls.
    media.play().catch(() => {});
  }
}

function connect(link, items, index) {
  link.href = items[index].file;
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    memorialFilm.pause();
    collection = items;
    viewer.showModal();
    display(index);
    closeButton.focus();
  });
}

function makeTile(item, index, items) {
  const link = document.createElement("a");
  const picture = document.createElement("span");
  picture.className = "picture";
  const image = new Image();
  image.loading = "lazy";
  image.decoding = "async";
  image.alt = item.duration ? "" : item.title;
  image.src = item.thumb;
  picture.append(image);
  link.append(picture);
  if (item.duration) {
    const time = document.createElement("span");
    time.className = "picture-action";
    time.textContent = item.duration;
    picture.append(time);
    link.append(item.title);
    link.setAttribute("aria-label", `播放视频：${item.title}，${item.duration}`);
  } else {
    link.setAttribute("aria-label", `放大照片：${item.title}`);
  }
  connect(link, items, index);
  return link;
}

const categories = new Set(album.photos.map((photo) => photo.category));
for (const category of ["全部", ...categories]) {
  const group = category === "全部" ? album.photos : album.photos.filter((photo) => photo.category === category);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = `${category} ${group.length}`;
  button.setAttribute("aria-pressed", String(category === "全部"));
  button.addEventListener("click", () => {
    filters.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    gallery.replaceChildren(...group.map(makeTile));
  });
  filters.append(button);
}
gallery.replaceChildren(...album.photos.map(makeTile));
films.replaceChildren(...album.videos.map(makeTile));
connect(document.querySelector("[data-cover]"), album.photos, 0);
const portrait = document.querySelector("[data-portrait]");
connect(portrait, album.photos, album.photos.findIndex(photo => photo.file === portrait.getAttribute("href")));
// Keep the viewer in timeline order even when the album is filtered.
const storyPhotos = [...document.querySelectorAll(".timeline .picture")].map(link =>
  album.photos.find(photo => photo.file === link.getAttribute("href"))
).filter(Boolean);
for (const link of document.querySelectorAll("[data-story-media]")) {
  const file = link.getAttribute("href");
  const items = file.startsWith("videos/") ? album.videos : storyPhotos;
  const index = items.findIndex(item => item.file === file);
  if (index >= 0) connect(link, items, index);
}
previous.addEventListener("click", () => display(position - 1));
next.addEventListener("click", () => display(position + 1));
closeButton.addEventListener("click", () => viewer.close());
viewer.addEventListener("close", () => {
  const wasVideo = Boolean(stage.querySelector("video"));
  clearStage();
  if (wasVideo) syncMusic();
});
viewer.addEventListener("keydown", (event) => {
  if (event.target.closest("video")) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    display(position + (event.key === "ArrowRight" ? 1 : -1));
  }
});
