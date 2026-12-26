/* Landing-page film: a large play button over the poster. Without this script the
   native controls still work. */
(function () {
  'use strict';
  document.querySelectorAll('[data-film]').forEach(function (film) {
    var video = film.querySelector('video');
    var play = film.querySelector('.film__play');
    if (!video || !play) return;
    video.controls = false;
    play.hidden = false;
    video.addEventListener('play', function () {
      play.hidden = true;
      video.controls = true;
    });
    play.addEventListener('click', function () {
      video.play();
      video.focus();
    });
  });
})();
