// Private S3 origin behind CloudFront for the Valkey workshops site.
//
// The guide is public documentation, so viewers are anonymous. The bucket is
// never public: only this distribution can read it (origin access control).
// Adapted from valkey-sandbox/valkey.io/infrastructure (the valkey.io mockup).
//
// Content is not part of the stack. It is published by
//   - GitHub Actions after each merge to main (the built site, everything except static/),
//   - infrastructure/scripts/publish.sh from a machine with the Workshop Studio
//     checkout (the ~430 MB of diagrams, recordings and images under static/).
import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  type StackProps,
  aws_cloudfront as cloudfront,
  aws_cloudfront_origins as origins,
  aws_iam as iam,
  aws_s3 as s3,
} from 'aws-cdk-lib';
import type { Construct } from 'constructs';

// Astro writes /05-caching/2-cache-aside/ as .../index.html; S3 has no directory
// index. Rewrite directory URLs and add the trailing slash Astro's links use.
export const INDEX_REWRITE = `function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else if (uri.indexOf('.', uri.lastIndexOf('/')) === -1) {
    return { statusCode: 301, statusDescription: 'Moved Permanently', headers: { location: { value: uri + '/' } } };
  }
  return request;
}
`;

export interface SiteStackProps extends StackProps {
  /** owner/name of the GitHub repository allowed to deploy, or undefined for no CI role. */
  githubRepo?: string;
  /** GitHub environment the deploy job runs in; the role trusts only that environment. */
  githubEnvironment?: string;
  /**
   * The repository's OIDC subject prefix when it uses GitHub's immutable subjects,
   * `repo:<owner>@<owner id>/<name>@<repo id>` (GET /repos/{owner}/{repo}/actions/oidc/customization/sub).
   * Undefined: the classic `repo:<owner>/<name>` subject.
   */
  githubSubjectPrefix?: string;
  /** ARN of an existing GitHub OIDC provider in the account (one per account). */
  githubOidcProviderArn?: string;
  /** Send X-Robots-Tag: noindex, nofollow (the site is a preview). */
  noIndex?: boolean;
}

export class SiteStack extends Stack {
  constructor(scope: Construct, id: string, props: SiteStackProps = {}) {
    super(scope, id, props);

    const bucket = new s3.Bucket(this, 'SiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      versioned: true,
      lifecycleRules: [
        { noncurrentVersionExpiration: Duration.days(30), abortIncompleteMultipartUploadAfter: Duration.days(7) },
      ],
      // The media under static/ is slow to re-upload; keep the bucket if the stack goes.
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const rewrite = new cloudfront.Function(this, 'IndexRewrite', {
      code: cloudfront.FunctionCode.fromInline(INDEX_REWRITE),
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      comment: 'Maps directory URLs to index.html.',
    });

    // The managed SecurityHeadersPolicy values. SAMEORIGIN (not DENY) because
    // lessons embed the animated diagram pages from this same site in iframes.
    const headers = new cloudfront.ResponseHeadersPolicy(this, 'SecurityHeaders', {
      comment: 'Security headers for the Valkey workshops site',
      securityHeadersBehavior: {
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.SAMEORIGIN, override: true },
        referrerPolicy: { referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: true },
        strictTransportSecurity: { accessControlMaxAge: Duration.days(365), includeSubdomains: true, override: true },
        xssProtection: { protection: true, modeBlock: true, override: true },
      },
      customHeadersBehavior: props.noIndex
        ? { customHeaders: [{ header: 'X-Robots-Tag', value: 'noindex, nofollow', override: true }] }
        : undefined,
    });

    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      comment: 'Valkey workshops',
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        compress: true,
        responseHeadersPolicy: headers,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        functionAssociations: [{ function: rewrite, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }],
      },
      // Without s3:ListBucket, S3 answers a missing key with 403.
      errorResponses: [
        { httpStatus: 403, responseHttpStatus: 404, responsePagePath: '/404.html', ttl: Duration.minutes(1) },
        { httpStatus: 404, responseHttpStatus: 404, responsePagePath: '/404.html', ttl: Duration.minutes(1) },
      ],
      // The default *.cloudfront.net certificate accepts TLS 1.0. With a custom
      // domain and an ACM certificate, set minimumProtocolVersion TLS_V1_2_2021.
      enableIpv6: true,
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_ALL,
    });

    // Publish = list, write and delete objects in this bucket, invalidate this distribution.
    const grantPublish = (role: iam.Role) => {
      role.addToPolicy(new iam.PolicyStatement({
        sid: 'ListSiteBucket',
        actions: ['s3:GetBucketLocation', 's3:ListBucket'],
        resources: [bucket.bucketArn],
      }));
      role.addToPolicy(new iam.PolicyStatement({
        sid: 'PublishSiteObjects',
        actions: ['s3:AbortMultipartUpload', 's3:DeleteObject', 's3:PutObject'],
        resources: [bucket.arnForObjects('*')],
      }));
      role.addToPolicy(new iam.PolicyStatement({
        sid: 'InvalidateSiteCache',
        actions: ['cloudfront:CreateInvalidation', 'cloudfront:GetInvalidation'],
        resources: [this.formatArn({ service: 'cloudfront', region: '', resource: 'distribution', resourceName: distribution.distributionId })],
      }));
      role.addToPolicy(new iam.PolicyStatement({
        sid: 'ReadStackOutputs',
        actions: ['cloudformation:DescribeStacks'],
        resources: [this.formatArn({ service: 'cloudformation', resource: 'stack', resourceName: `${this.stackName}/*` })],
      }));
    };

    // GitHub Actions deploy role (OIDC: no stored keys). Only jobs in the given
    // environment of the given repository can assume it.
    if (props.githubRepo) {
      if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(props.githubRepo)) {
        throw new Error(`githubRepo must look like owner/name, got ${props.githubRepo}`);
      }
      const environment = props.githubEnvironment ?? 'production';
      if (!/^[A-Za-z0-9_.-]+$/.test(environment)) throw new Error(`githubEnvironment must be a plain name, got ${environment}`);

      // With immutable subjects GitHub sends repo:<owner>@<id>/<name>@<id>:environment:<env>.
      // The IDs survive a rename and cannot be reused by a new repository with the old name.
      let subjectPrefix = `repo:${props.githubRepo}`;
      if (props.githubSubjectPrefix) {
        const m = /^repo:([A-Za-z0-9_.-]+)@(\d+)\/([A-Za-z0-9_.-]+)@(\d+)$/.exec(props.githubSubjectPrefix);
        if (!m || `${m[1]}/${m[3]}`.toLowerCase() !== props.githubRepo.toLowerCase()) {
          throw new Error(`githubSubjectPrefix must look like repo:<owner>@<id>/<name>@<id> for ${props.githubRepo}, got ${props.githubSubjectPrefix}`);
        }
        subjectPrefix = props.githubSubjectPrefix;
      }

      const providerArn = props.githubOidcProviderArn
        ?? new iam.OidcProviderNative(this, 'GitHubOidc', {
          url: 'https://token.actions.githubusercontent.com',
          clientIds: ['sts.amazonaws.com'],
          removalPolicy: RemovalPolicy.RETAIN,
        }).oidcProviderArn;

      const role = new iam.Role(this, 'GitHubDeployRole', {
        assumedBy: new iam.WebIdentityPrincipal(providerArn, {
          StringEquals: {
            'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
            'token.actions.githubusercontent.com:sub': `${subjectPrefix}:environment:${environment}`,
          },
        }),
        description: `GitHub Actions deploy for ${props.githubRepo} (environment ${environment})`,
        maxSessionDuration: Duration.hours(1),
      });
      grantPublish(role);
      new CfnOutput(this, 'GitHubDeployRoleArn', { value: role.roleArn, description: 'Set as AWS_DEPLOY_ROLE_ARN on the GitHub environment.' });
    }

    new CfnOutput(this, 'WebsiteUrl', { value: `https://${distribution.distributionDomainName}`, description: 'HTTPS URL' });
    new CfnOutput(this, 'SiteBucketName', { value: bucket.bucketName, description: 'Private content bucket' });
    new CfnOutput(this, 'DistributionId', { value: distribution.distributionId, description: 'CloudFront distribution ID' });
  }
}
