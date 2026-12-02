import type { ReactNode } from 'react'

export default function PageHeader({ title, description, action, home = false }: {
  title: string
  description: string
  action?: ReactNode
  home?: boolean
}) {
  return <header className={home ? 'page-heading page-banner home-banner' : 'page-heading page-banner'}>
    <div className="banner-copy">
      <h1>{title}</h1>
      <p>{description}</p>
      {home && action}
    </div>
    {home ? <div className="banner-art" aria-hidden="true">
      <div className="art-orbit" />
      <div className="art-calendar">
        <div className="art-calendar-grid">
          {Array.from({ length: 12 }, (_, index) => <span key={index} />)}
        </div>
      </div>
    </div> : action}
  </header>
}
