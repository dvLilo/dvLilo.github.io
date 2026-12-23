const find = s => document.querySelector(s);
document.title = profile.name + " — Frontend Developer";
find("h1").textContent = profile.name;
find(".role").textContent = profile.role;
const intro = find(".intro");
find(".phrase").textContent = profile.intro;
let clicks = 0;
let returnTimer;
intro.addEventListener("click", () => {
  clicks += 1;
  const count = String(clicks).padStart(2, "0");
  find(".count").textContent = "// " + count + (clicks === 1 ? " click" : " clicks");
  find(".feedback").textContent = clicks + (clicks === 1 ? " click" : " clicks");
  intro.classList.add("show-code");
  clearTimeout(returnTimer);
  returnTimer = setTimeout(() => intro.classList.remove("show-code"), 2300);
});
find("#about div").textContent = "I’m " + profile.name + ". My favorite part of frontend development is getting the little interactions right. I also like following a click all the way to the database and figuring out the logic in between.";
find("#contact a").textContent = profile.email + " ↗";
document.querySelectorAll("[data-email]").forEach(a => a.href = "mailto:" + profile.email);

const menu = find(".menu");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", open);
  menu.textContent = open ? "Close" : "Explore";
  find("header").classList.toggle("open", open);
}
menu.onclick = () => toggleMenu(!find("header").classList.contains("open"));
find("nav").onclick = () => toggleMenu(false);
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && find("header").classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
const slider = find("#distortion");
slider.value = profile.distortion * 100;
slider.oninput = () => {
  profile.distortion = slider.valueAsNumber / 100;
  slider.setAttribute("aria-valuetext", slider.value + "%");
  slider.style.setProperty("--level", slider.value + "%");
};
slider.oninput();

const music = find("#soundtrack");
const musicButton = find(".music");
music.volume = .28;
function updateMusicButton() {
  const label = music.paused ? "Play ambient music" : "Pause ambient music";
  musicButton.classList.toggle("paused", music.paused);
  musicButton.setAttribute("aria-label", label);
  musicButton.title = label;
}
music.addEventListener("play", updateMusicButton);
music.addEventListener("pause", updateMusicButton);
musicButton.onclick = async () => {
  if (!music.paused) return music.pause();
  try {
    await music.play();
  } catch (error) {
    if (error.name === "AbortError") return;
    updateMusicButton();
    musicButton.title = "Music unavailable. Click to retry.";
    console.warn("Unable to play ambient music", error);
  }
};
