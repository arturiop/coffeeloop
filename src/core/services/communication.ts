import { Composio } from "@composio/core";
import { env } from "../utils/envConfig";

export class CoffeeLoopService {
  private composio: Composio;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
    this.composio = new Composio({
      apiKey: env.COMPOSIO_API_KEY!,
    });
  }

  async getSlackFile(fileId: string): Promise<any> {
    const res = await this.composio.tools.execute(
      "SLACK_RETRIEVE_DETAILED_INFORMATION_ABOUT_A_FILE",
      {
        userId: this.userId,
        arguments: {
          file: fileId,
        },
        dangerouslySkipVersionCheck: true,
      }
    );

    if (!res?.data?.file) {
      throw new Error(`Slack file not found: ${fileId}`);
    }

    return res.data.file;
  }
  async getSlackUsersByChannel(channelId: string) {
    const users: any[] = [];
    let cursor: string | undefined;
  
    do {
      const membersRes = await this.composio.tools.execute(
        "SLACK_RETRIEVE_CONVERSATION_MEMBERS_LIST",
        {
          userId: this.userId,
          arguments: {
            channel: channelId,
            cursor,
          },
        }
      );
  
      const memberIds: any = membersRes.data.members || [];
      cursor = (membersRes.data.response_metadata as any)?.next_cursor;
  
      for (const slackUserId of memberIds) {
        const userRes = await this.composio.tools.execute(
          "SLACK_RETRIEVE_DETAILED_USER_INFORMATION",
          {
            userId: this.userId,
            arguments: {
              user: slackUserId,
            },
          }
        );
  
        const u = userRes.data.user as any;
  
        if (u.is_bot) continue;
        if (!u.profile?.email) continue;
  
        users.push({
          slackId: u.id,
          name: u.real_name || u.name,
          email: u.profile.email,
          timezone: u.tz,
        });
      }
    } while (cursor);
  
    return users;
  }

  async getSlackUsers(options?: { limit?: number }) {
    const users: any[] = [];
    let cursor: string | undefined;

    while (true) {
      const res = await this.composio.tools.execute(
        "SLACK_LIST_ALL_USERS",
        {
          userId: this.userId,
          version: "20260204_00",
          arguments: {
            limit: options?.limit ?? 200,
            cursor,
          },
        }
      );

      const data = res.data as any;

      if (!data?.members) {
        throw new Error("No members in Slack response");
      }

      users.push(...data.members);

      cursor = data.response_metadata?.next_cursor;
      if (!cursor) break;
    }

    return users;
  }
}

export default new CoffeeLoopService("pg-test-f905fbcf-af66-433e-bdef-a2750bf1cf6f");