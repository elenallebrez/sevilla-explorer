(function () {
  const images = [
    "../data/resources/places/CatedralDeSevilla.jpg",
    "../data/resources/places/PlazaDeEspana.jpg",
    "../data/resources/places/RealAlcazarDeSevilla.jpg",
    "../data/resources/places/TorreDelOro.jpg",
    "../data/resources/places/ParqueDeMariaLuisa.jpg",
  ];

  const slide = document.querySelector(".hero-slide");
  if (!slide) return;

  let index = 0;
  const setImage = () => {
    const image = new Image();
    const nextImage = images[index % images.length];
    image.onload = () => slide.style.setProperty("--hero-image", `url("${nextImage}")`);
    image.onerror = () => slide.style.setProperty("--hero-image", `url("${window.sevillaUi.FALLBACK_IMAGE}")`);
    image.src = nextImage;
    index += 1;
  };

  setImage();
  window.setInterval(setImage, 4500);
})();
