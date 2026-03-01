/**
 * Task 6: VideoCard — displays a YouTube video's thumbnail, title, and channel name.
 * When the card is clicked, opens the video in a new browser tab using video_url.
 */
export default function VideoCard({
  videoUrl,
  title = 'Watch video',
  thumbnailUrl,
  channelName,
}) {
  const handleClick = () => {
    if (videoUrl) window.open(videoUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="video-card"
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      aria-label={`Play video: ${title}${channelName ? ` from ${channelName}` : ''}`}
    >
      <div className="video-card-thumb">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt="" />
        ) : (
          <div className="video-card-placeholder">▶</div>
        )}
      </div>
      <div className="video-card-body">
        <div className="video-card-title">{title}</div>
        {channelName && (
          <div className="video-card-channel">{channelName}</div>
        )}
        <div className="video-card-hint">Opens in new tab</div>
      </div>
    </div>
  );
}
