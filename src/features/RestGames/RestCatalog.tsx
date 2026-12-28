'use client';

import Image from 'next/image';
import Link from 'next/link';
import { PORTAL_GAMES, type PortalGameEntry, type PortalGameId } from './gamesRegistry';
import styles from './RestCatalog.module.css';

function renderGameGlyph(id: PortalGameId) {
  switch (id) {
    case 'bastion':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M4 20V8h3V5h3v3h4V5h3v3h3v12H4Z" />
          <path d="M10 20v-5a2 2 0 0 1 4 0v5" />
        </svg>
      );
    case 'singularity':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="4" />
          <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-24 12 12)" />
          <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(24 12 12)" />
        </svg>
      );
    case 'block-blast':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor">
          <rect x="3" y="3" width="8" height="8" rx="2" />
          <rect x="13" y="3" width="8" height="8" rx="2" opacity="0.7" />
          <rect x="3" y="13" width="8" height="8" rx="2" opacity="0.7" />
          <rect x="13" y="13" width="8" height="8" rx="2" />
        </svg>
      );
    case 'tetris':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor">
          <rect x="4" y="14" width="5" height="5" rx="1" />
          <rect x="9.5" y="14" width="5" height="5" rx="1" />
          <rect x="15" y="14" width="5" height="5" rx="1" />
          <rect x="9.5" y="8.5" width="5" height="5" rx="1" />
        </svg>
      );
    case 'backgammon':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="12" y1="4" x2="12" y2="20" />
          <circle cx="7.5" cy="9" r="2" fill="currentColor" />
          <circle cx="16.5" cy="15" r="2" fill="currentColor" />
        </svg>
      );
    case 'frog':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="7" cy="12" r="3" fill="currentColor" />
          <circle cx="13" cy="9" r="3" />
          <circle cx="17" cy="15" r="3" fill="currentColor" />
        </svg>
      );
    default:
      return null;
  }
}

function getBannerBackground(game: PortalGameEntry): string {
  switch (game.id) {
    case 'bastion':
      return 'radial-gradient(circle at 20% 25%, rgba(234, 179, 8, 0.28), #0d1017 72%)';
    case 'singularity':
      return 'radial-gradient(circle at 20% 25%, rgba(139, 92, 246, 0.28), #0d1017 72%)';
    case 'block-blast':
      return 'radial-gradient(circle at 20% 25%, rgba(56, 189, 248, 0.26), #0d1017 72%)';
    case 'tetris':
      return 'radial-gradient(circle at 20% 25%, rgba(52, 211, 153, 0.26), #0d1017 72%)';
    case 'backgammon':
      return 'radial-gradient(circle at 20% 25%, rgba(251, 191, 36, 0.24), #0d1017 72%)';
    case 'frog':
      return 'radial-gradient(circle at 20% 25%, rgba(16, 185, 129, 0.26), #0d1017 72%)';
    default:
      return '#0d1017';
  }
}

export function RestCatalog() {
  const featuredGame = PORTAL_GAMES.find((game) => game.isFeatured) ?? PORTAL_GAMES[0];
  const otherGames = PORTAL_GAMES.filter((game) => game.id !== featuredGame.id);

  return (
    <div className={styles.catalogPage}>
      <header className={styles.catalogHeader}>
        <div>
          <h1 className={styles.catalogTitle}>Каталог игр</h1>
          <p className={styles.catalogLead}>
            Выберите игру для отдыха. Каждая игра запускается в отдельном окне без бокового меню
            и виджетов портала, чтобы не расходовать лишние ресурсы браузера.
          </p>
        </div>
      </header>

      <section className={styles.featuredCard} aria-label={featuredGame.title}>
        <div className={styles.featuredBody}>
          <div className={styles.featuredBadgeRow}>
            {featuredGame.badge && <span className={styles.featuredBadge}>{featuredGame.badge}</span>}
            <span className={styles.genreChipDark}>{featuredGame.genre}</span>
          </div>
          <h2 className={styles.featuredTitle}>{featuredGame.title}</h2>
          <p className={styles.featuredDesc}>{featuredGame.description}</p>
          <div className={styles.tagsRow}>
            {featuredGame.tags.map((tag) => (
              <span key={tag} className={styles.tagPillDark}>
                {tag}
              </span>
            ))}
          </div>
          <Link href={featuredGame.href} className={styles.featuredCta}>
            Запустить игру →
          </Link>
        </div>

        <div className={styles.featuredArtwork} aria-hidden="true">
          <Image
            src="/games/keep-on-mining/sprites/pickaxe_14.webp"
            alt=""
            width={78}
            height={78}
            unoptimized
            style={{ objectFit: 'contain' }}
          />
          <Image
            src="/games/keep-on-mining/sprites/rock_gold.webp"
            alt=""
            width={104}
            height={104}
            unoptimized
            style={{ objectFit: 'contain' }}
          />
          <Image
            src="/games/keep-on-mining/sprites/diamond.webp"
            alt=""
            width={68}
            height={68}
            unoptimized
            style={{ objectFit: 'contain' }}
          />
        </div>
      </section>

      <section className={styles.gamesGrid} aria-label="Другие игры портала">
        {otherGames.map((game) => (
          <article key={game.id} className={styles.gameCard}>
            <div className={styles.cardBanner} style={{ background: getBannerBackground(game) }}>
              <div className={styles.cardGlyph}>{renderGameGlyph(game.id)}</div>
              <span className={styles.cardGenrePill}>{game.genre}</span>
            </div>
            <div className={styles.cardContent}>
              <h3 className={styles.cardTitle}>{game.title}</h3>
              <p className={styles.cardDesc}>{game.description}</p>
              <div className={styles.tagsRow}>
                {game.tags.map((tag) => (
                  <span key={tag} className={styles.tagPillLight}>
                    {tag}
                  </span>
                ))}
              </div>
              <Link href={game.href} className={styles.cardLaunchLink}>
                Открыть в игровом окне
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
