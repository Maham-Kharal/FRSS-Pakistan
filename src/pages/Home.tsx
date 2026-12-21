import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDatasetStats } from "../api/hooks";
import { fmt } from "../lib/colors";

const heroVideo = `${import.meta.env.BASE_URL}swat-forest.mp4`;

export default function Home() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const data = useDatasetStats().data;
  const squares = data?.parts.reduce((sum, p) => sum + p.squares, 0);
  const samples = data?.parts.reduce((sum, p) => sum + p.images, 0);
  return (
    <div className="home-page">
      <section className="forest-hero" aria-labelledby="hero-title">
        <video
  ref={videoRef}
  className="forest-hero-video"
  src={heroVideo}
  muted
  playsInline
  preload="auto"
  aria-hidden="true"
  onLoadedMetadata={e => {
    const video = e.currentTarget;
    video.currentTime = Math.max(0, video.duration - 15);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      void video.play().catch(() => {});
  }}
  onEnded={e => {
    const video = e.currentTarget;
    video.currentTime = Math.max(0, video.duration - 15);
    void video.play().catch(() => {});
  }}
  onPlay={() => setPlaying(true)}
  onPause={() => setPlaying(false)}
/>
        <div className="forest-hero-shade" />
        <div className="forest-hero-content">
          <p className="hero-location">ABBOTTABAD &nbsp; / &nbsp; MANSEHRA &nbsp; / &nbsp; SWAT</p>
          <h1 id="hero-title">Understand our forests.<br />See how they change.</h1>
          <p>Explore forest cover, land changes and historical wildfire activity through satellite imagery.</p>
          <div className="hero-actions">
            <Link to="/analyse" className="hero-primary">Analyse an area <span className="hero-arrow" aria-hidden="true" /></Link>
            <Link to="/about" className="hero-secondary">About the project</Link>
          </div>
        </div>
        <div className="hero-credit">
  <span>Swat Valley - Footage by Swkclicks</span>
  <button className="hero-motion" onClick={() => {
    const v = videoRef.current;
    if (v?.paused) void v.play().catch(() => {});
    else v?.pause();
  }}>{playing ? "Pause video" : "Play video"}</button>
</div>
      </section>
      <section className="home-figures" aria-label="Study coverage">
        <div><strong>{squares === undefined ? "422" : fmt(squares)}</strong><span>Study areas</span></div>
        <div><strong>{samples === undefined ? "13,082" : fmt(samples)}</strong><span>Satellite image sets</span></div>
        <div><strong>2019–2026</strong><span>Historical coverage</span></div>
      </section>
      <section className="home-explore">
        <div>
          <h2>Explore the landscape over time</h2>
          <p>Choose a location, compare summers and view the available evidence.</p>
        </div>
        <div className="home-explore-links">
          <Link to="/analyse"><span>Custom area analysis</span><span className="hero-arrow" aria-hidden="true" /></Link>
          <Link to="/analyse?view=layers"><span>Forest and land-cover maps</span><span className="hero-arrow" aria-hidden="true" /></Link>
          <Link to="/analyse?view=fires"><span>Historical wildfire activity</span><span className="hero-arrow" aria-hidden="true" /></Link>
        </div>
      </section>
      <p className="home-data-note">Research preview: current forest and land-cover results use Dynamic World reference labels. Trained-model results will replace them after evaluation.</p>
    </div>
  );
}

