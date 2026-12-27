import { Helmet } from 'react-helmet-async';
import { pageUrl } from '../utils/urls';

const BASE = 'https://wakuwakuislands.com';

export default function StaticPageSEO({ route, title, description }) {
  const url = `${BASE}${pageUrl(route)}`;
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={`${BASE}/og-image.png`} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
    </Helmet>
  );
}
