// CDK entry point: npx cdk deploy (from infrastructure/). Region is fixed to us-east-1.
// Context (cdk.json or -c): github_repo, github_environment, github_subject_prefix, github_oidc_provider_arn, allow_crawlers.
import { App } from 'aws-cdk-lib';
import { SiteStack } from '../src/site-stack.ts';

const app = new App();
const context = (key: string): string | undefined => {
  const value = app.node.tryGetContext(key);
  return value === undefined || value === null || value === '' ? undefined : String(value);
};

new SiteStack(app, 'ValkeyWorkshopsSite', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'us-east-1' },
  description: 'Valkey workshops: private S3 origin behind an HTTPS CloudFront distribution',
  githubRepo: context('github_repo'),
  githubEnvironment: context('github_environment'),
  githubSubjectPrefix: context('github_subject_prefix'),
  githubOidcProviderArn: context('github_oidc_provider_arn'),
  noIndex: context('allow_crawlers') !== 'true',
  tags: { Project: 'valkey-workshops' },
});
