import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {usePluginData} from '@docusaurus/useGlobalData';
import Layout from '@theme/Layout';
import type {BlogHomeData} from '../plugins/blogHomeData';
import styles from './index.module.css';

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export default function Home() {
  const {siteConfig} = useDocusaurusContext();
  const {allTopicsPath, recentPosts, topics} = usePluginData('docusaurus-plugin-content-blog') as BlogHomeData;

  return (
    <Layout description={siteConfig.tagline}>
      <main className={styles.home}>
        <header className={styles.hero}>
          <h1>{siteConfig.title}</h1>
          <p>{siteConfig.tagline}</p>
          <Link className="button button--primary" to="/blog">Read the blog</Link>
        </header>

        {recentPosts.length > 0 && (
          <section className={styles.section} aria-labelledby="recent-posts-heading">
            <div className={styles.sectionHeader}>
              <h2 id="recent-posts-heading">Recent posts</h2>
              <Link to="/blog">All posts</Link>
            </div>
            <ul className={styles.postList}>
              {recentPosts.map(({title, permalink, date}) => (
                <li key={permalink} className={styles.postItem}>
                  <Link className={styles.postLink} to={permalink}>{title}</Link>
                  <time className={styles.postDate} dateTime={date}>
                    {dateFormatter.format(new Date(date))}
                  </time>
                </li>
              ))}
            </ul>
          </section>
        )}

        {topics.length > 0 && (
          <section className={styles.section} aria-labelledby="topics-heading">
            <div className={styles.sectionHeader}>
              <h2 id="topics-heading">Browse by topic</h2>
              <Link to={allTopicsPath}>All topics</Link>
            </div>
            <ul className={styles.topicList}>
              {topics.map(({label, permalink, count}) => (
                <li key={permalink}>
                  <Link className={styles.topicLink} to={permalink}>
                    <span className={styles.topicLabel}>{label}</span>
                    <span className={styles.topicCount}>{count} {count === 1 ? 'article' : 'articles'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </Layout>
  );
}
