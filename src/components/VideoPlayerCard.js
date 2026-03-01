/**
 * Task 6: Video player card — thumbnail + title; click opens video in new tab.
 */
export default function VideoPlayerCard({ videoUrl, title = 'Watch video', thumbnailUrl }) {
  const handleClick = () => {
    if (videoUrl) window.open(videoUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="video-player-card"
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      aria-label={`Play video: ${title}`}
    >
      <div className="video-player-card-thumb">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt="" />
        ) : (
          <div className="video-player-card-placeholder">▶</div>
        )}
      </div>
      <div className="video-player-card-title">{title}</div>
      <div className="video-player-card-hint">Opens in new tab</div>
    </div>
  );
}
