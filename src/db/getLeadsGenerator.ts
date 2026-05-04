import { paginateScan, type ScanCommandOutput, } from "@aws-sdk/client-dynamodb"
import { dynamoClient } from "../clients/dynamoClient.js"
import { env } from "../config/env.js"

export function getLeadsGenerator() {
  const paginator = paginateScan(
    { client: dynamoClient },
    { TableName: env.DYNAMO_LEADS_TABLE }
  )

  return paginator;
}