import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {usePluginData} from '@docusaurus/useGlobalData';
import Layout from '@theme/Layout';
import type {BlogHomeData} from '../plugins/blogHomeData';
import styles from './index.module.css';

export default function Home() {
  const {siteConfig} = useDocusaurusContext();
  const {allTopicsPath, topics} = usePluginData('docusaurus-plugin-content-blog') as BlogHomeData;

  return (
    <Layout description={siteConfig.tagline}>
      <main className={styles.home}>
        <header className={styles.hero}>
          <h1>{siteConfig.title}</h1>
          <p>{siteConfig.tagline}</p>
          <Link className="button button--primary" to="/blog">Read the blog</Link>
        </header>

        {topics.length > 0 && (
          <section className={styles.topics} aria-labelledby="topics-heading">
            <div className={styles.topicsHeader}>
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
