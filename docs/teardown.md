# Teardown

How to remove everything Trophy Room created in AWS. Run the commands from the repo root, signed in to the right account (`aws sso login`).

**This permanently deletes the app's data in dev and prod.** Tables, buckets and log groups are deleted with their stacks on purpose; `infra/test/app.test.ts` fails if any resource is set to be retained.

The order matters: the pipeline goes first so a push can't redeploy what you just deleted, and `CDKToolkit` goes last because CDK uses its roles to delete the other stacks.

## 1. Pipeline

```powershell
npm run cdk -w infra -- destroy Pipeline --exclusively
```

This doesn't delete the stacks the pipeline deployed. If a run is in progress, wait for it to finish first.

## 2. App stacks

```powershell
npm run cdk -w infra -- destroy "Pipeline/Dev/*" "Pipeline/Prod/*" --exclusively
```

## 3. GitHub connection

This stack has termination protection, so turn that off first.

```powershell
aws cloudformation update-termination-protection --stack-name TrophyRoom-GitHubConnection --no-enable-termination-protection
```

```powershell
npm run cdk -w infra -- destroy GitHubConnection --exclusively
```

## 4. Leftover log groups

AWS creates some log groups at run time, outside CloudFormation. The known one belongs to the Lambda that empties the artifacts bucket; CDK has no setting for it. List what's left:

```powershell
aws logs describe-log-groups --log-group-name-prefix /aws/lambda/TrophyRoom- --query "logGroups[].logGroupName" --output text
```

Delete each one:

```powershell
aws logs delete-log-group --log-group-name <name>
```

## 5. CDK bootstrap

**Skip this if anything else in the account uses CDK.** `CDKToolkit` is shared by every CDK app in the account and region.

1. Turn off termination protection:

   ```powershell
   aws cloudformation update-termination-protection --stack-name CDKToolkit --no-enable-termination-protection
   ```

2. Delete the stack:

   ```powershell
   aws cloudformation delete-stack --stack-name CDKToolkit
   ```

3. Its staging bucket, `cdk-hnb659fds-assets-<account-id>-us-east-1`, is retained. In the S3 console, choose **Empty**, then **Delete**. The bucket is versioned, so `aws s3 rm --recursive` isn't enough.

## 6. Outside CDK

These were set up by hand, so remove them by hand if you no longer want them:

- The AWS Budgets monthly budget
- The IAM Identity Center user and permission set
- The AWS Connector app, in GitHub under **Settings → Applications**

## 7. Check nothing is left

```powershell
aws cloudformation describe-stacks --query "Stacks[].StackName" --output text
```

```powershell
aws s3api list-buckets --query "Buckets[].Name" --output text
```

```powershell
aws logs describe-log-groups --query "logGroups[].logGroupName" --output text
```
