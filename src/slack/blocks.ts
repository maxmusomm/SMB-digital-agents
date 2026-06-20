export function generateDailyReportBlocks(dateString: string, matched: any[], unmatched: any[]) {
  const blocks: any[] = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `📋 DAILY TENDER REPORT — ${dateString}`,
      }
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "*Matched Tenders (CAN BID)*"
      }
    },
    { type: "divider" }
  ];

  if (matched.length === 0) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: "_No tenders matched your profile today._"
      }
    });
  } else {
    for (const item of matched) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*${item.tender.ref_number}* - ${item.tender.title}\n*Deadline:* ${new Date(item.tender.deadline).toLocaleDateString()} | *Est. Value:* K${item.tender.value_estimate}\n*Reason:* ${item.match.reason}`
        },
        accessory: {
          type: "button",
          text: {
            type: "plain_text",
            text: "View Full Details"
          },
          value: item.tender.id,
          action_id: "view_tender_details"
        }
      });
    }
  }

  blocks.push({
    type: "section",
    text: {
      type: "mrkdwn",
      text: "*Unmatched / Skipped Tenders (NO-BID)*"
    }
  });
  blocks.push({ type: "divider" });

  if (unmatched.length === 0) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: "_No skipped tenders today._"
      }
    });
  } else {
    for (const item of unmatched) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*${item.tender.ref_number}* - ${item.tender.title}\n*Reason:* ${item.match.reason}`
        },
        accessory: {
          type: "button",
          text: {
            type: "plain_text",
            text: "Override to BID"
          },
          value: item.tender.id,
          action_id: "override_to_bid"
        }
      });
    }
  }

  return blocks;
}

export function generateProfileBlocks(profile: any) {
  return [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: "🏢 Current Company Profile"
      }
    },
    {
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Services:*\n${profile.services.join(', ') || 'None set'}`
        },
        {
          type: "mrkdwn",
          text: `*Locations:*\n${profile.locations.join(', ') || 'None set'}`
        },
        {
          type: "mrkdwn",
          text: `*Min Value:*\nK${profile.min_value}`
        },
        {
          type: "mrkdwn",
          text: `*Max Value:*\nK${profile.max_value}`
        },
        {
          type: "mrkdwn",
          text: `*Excluded Categories:*\n${profile.excluded_cats.join(', ') || 'None'}`
        }
      ]
    },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: "To change any of these, just send me a message! e.g., 'We now do cleaning up to K2M.'"
        }
      ]
    }
  ];
}
