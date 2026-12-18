// Security properties of the site stack, checked on the synthesized template.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { SiteStack, INDEX_REWRITE } from '../src/site-stack.ts';

const synth = (props = {}) => {
  const app = new App();
  const stack = new SiteStack(app, 'Test', { env: { account: '123456789012', region: 'us-east-1' }, ...props });
  return Template.fromStack(stack);
};
const ci = synth({ githubRepo: 'rlunar/valkey-workshops', githubEnvironment: 'production', noIndex: true });

test('the bucket is private, encrypted and TLS-only', () => {
  ci.hasResourceProperties('AWS::S3::Bucket', {
    PublicAccessBlockConfiguration: { BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true },
    BucketEncryption: { ServerSideEncryptionConfiguration: [{ ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } }] },
    OwnershipControls: { Rules: [{ ObjectOwnership: 'BucketOwnerEnforced' }] },
  });
  const policies = Object.values(ci.findResources('AWS::S3::BucketPolicy'));
  assert.equal(policies.length, 1);
  const statements = policies[0].Properties.PolicyDocument.Statement;
  // Deny without TLS, and allow reads only to CloudFront for this distribution.
  assert.ok(statements.some((s: any) => s.Effect === 'Deny' && s.Condition?.Bool?.['aws:SecureTransport'] === 'false'));
  for (const s of statements.filter((x: any) => x.Effect === 'Allow')) {
    assert.deepEqual(s.Principal, { Service: 'cloudfront.amazonaws.com' });
    assert.ok(s.Condition?.StringEquals?.['AWS:SourceArn'], 'Allow must be scoped to the distribution');
    assert.deepEqual([s.Action].flat(), ['s3:GetObject']);
  }
});

test('CloudFront reads through OAC and redirects HTTP to HTTPS', () => {
  ci.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
  ci.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: Match.objectLike({
      DefaultCacheBehavior: Match.objectLike({ ViewerProtocolPolicy: 'redirect-to-https', AllowedMethods: ['GET', 'HEAD'] }),
      DefaultRootObject: 'index.html',
    }),
  });
});

test('security headers allow same-origin frames (embedded diagrams) and send noindex', () => {
  ci.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
    ResponseHeadersPolicyConfig: Match.objectLike({
      SecurityHeadersConfig: Match.objectLike({
        FrameOptions: { FrameOption: 'SAMEORIGIN', Override: true },
        StrictTransportSecurity: Match.objectLike({ AccessControlMaxAgeSec: 31536000 }),
      }),
      CustomHeadersConfig: { Items: [{ Header: 'X-Robots-Tag', Value: 'noindex, nofollow', Override: true }] },
    }),
  });
  const open = synth({ noIndex: false });
  open.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
    ResponseHeadersPolicyConfig: Match.objectLike({ CustomHeadersConfig: Match.absent() }),
  });
});

test('the deploy role trusts only one environment of one repository', () => {
  ci.hasResourceProperties('AWS::IAM::Role', {
    AssumeRolePolicyDocument: {
      Statement: [Match.objectLike({
        Action: 'sts:AssumeRoleWithWebIdentity',
        Condition: {
          StringEquals: {
            'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
            'token.actions.githubusercontent.com:sub': 'repo:rlunar/valkey-workshops:environment:production',
          },
        },
      })],
    },
    MaxSessionDuration: 3600,
  });
});

test('with immutable subjects the role trusts the ID-based subject', () => {
  const prefix = 'repo:rlunar@2453805/valkey-workshops@1489135371';
  synth({ githubRepo: 'rlunar/valkey-workshops', githubSubjectPrefix: prefix }).hasResourceProperties('AWS::IAM::Role', {
    AssumeRolePolicyDocument: {
      Statement: [Match.objectLike({
        Condition: { StringEquals: Match.objectLike({ 'token.actions.githubusercontent.com:sub': `${prefix}:environment:production` }) },
      })],
    },
  });
  assert.throws(() => synth({ githubRepo: 'rlunar/valkey-workshops', githubSubjectPrefix: 'repo:someone@1/other@2' }), /githubSubjectPrefix/);
  assert.throws(() => synth({ githubRepo: 'rlunar/valkey-workshops', githubSubjectPrefix: 'repo:rlunar/valkey-workshops' }), /githubSubjectPrefix/);
});

test('the deploy role can only publish this bucket and invalidate this distribution', () => {
  const policies = Object.values(ci.findResources('AWS::IAM::Policy'));
  const statements = policies.flatMap((p: any) => p.Properties.PolicyDocument.Statement);
  const actions = statements.flatMap((s: any) => [s.Action].flat()).sort();
  assert.deepEqual(actions, [
    'cloudformation:DescribeStacks', 'cloudfront:CreateInvalidation', 'cloudfront:GetInvalidation',
    's3:AbortMultipartUpload', 's3:DeleteObject', 's3:GetBucketLocation', 's3:ListBucket', 's3:PutObject',
  ]);
  for (const s of statements) assert.notEqual(s.Resource, '*', `${s.Sid} must name its resource`);
});

test('no CI role without a repository, and the repository name is validated', () => {
  synth().resourceCountIs('AWS::IAM::Role', 0);
  assert.throws(() => synth({ githubRepo: 'not a repo' }), /owner\/name/);
});

test('directory URLs map to index.html; extensionless paths get a trailing slash', () => {
  const handler = new Function(`${INDEX_REWRITE}; return handler;`)();
  assert.equal(handler({ request: { uri: '/05-caching/' } }).uri, '/05-caching/index.html');
  assert.equal(handler({ request: { uri: '/05-caching' } }).headers.location.value, '/05-caching/');
  assert.equal(handler({ request: { uri: '/static/diagrams/kit/index.html' } }).uri, '/static/diagrams/kit/index.html');
});
