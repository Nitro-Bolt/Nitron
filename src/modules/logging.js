const {
  AttachmentBuilder,
  AuditLogEvent,
  DMChannel,
  MessageType
} = require('discord.js');
const { unifiedDiff } = require('difflib');
const { stringifyMessageContent } = require('./star-board.js')
const client = require('../client');
const config = process.env;

const getImageMetadataChange = (oldMessage, newMessage) => {
  if (!oldMessage.attachments || !newMessage.attachments) return null;
  if (oldMessage.attachments.size !== 1 || newMessage.attachments.size !== 1) return null;

  const oldAttachment = oldMessage.attachments.first();
  const newAttachment = newMessage.attachments.first();

  if (!oldAttachment || !newAttachment) return null;

  const changes = [];
  let altTextDiff = null;
  let spoilerChange = null;

  if (oldAttachment.description !== newAttachment.description) {
    changes.push('alt text');
    const oldAltText = oldAttachment.description ?? '';
    const newAltText = newAttachment.description ?? '';
    altTextDiff = unifiedDiff(
      oldAltText.split('\n'),
      newAltText.split('\n'),
      { lineterm: '' }
    )
      .join('\n')
      .replace(/^-{3} \n\+{3} \n/, '');
  }

  if (oldAttachment.spoiler !== newAttachment.spoiler) {
    changes.push('spoiler status');
    spoilerChange = newAttachment.spoiler ? 'added' : 'removed';
  }

  if (changes.length === 0) return null;

  return {
    attachment: newAttachment,
    changes,
    altTextDiff,
    spoilerChange
  };
};

const editedMessage = async (oldMessage, newMessage) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  if (
    newMessage.channel instanceof DMChannel ||
    newMessage.channel.id === config.modChannelId ||
    newMessage.channel.id === config.adminChannelId ||
    newMessage.channel.id === config.logChannelId ||
    newMessage.channel.id === config.starboardChannelId ||
    oldMessage.partial ||
    (!oldMessage.content && !oldMessage.attachments) ||
    oldMessage.author.bot ||
    newMessage.editedTimestamp == null 
  ) {
    return;
  }

  const diff = unifiedDiff(
    oldMessage.content.split('\n'),
    newMessage.content.split('\n'),
    { lineterm: '' }
  )
  .join('\n')
  .replace(/^-{3} \n\+{3} \n/, '');

  let log = {
    allowedMentions: { parse: [] }
  };

  const imageMetadata = getImageMetadataChange(oldMessage, newMessage);

  if (oldMessage.pinned !== newMessage.pinned) {
    log.content = `📌 [Message](${newMessage.url}) by <@${newMessage.author.id}> was ${newMessage.pinned ? '' : 'un'}pinned in ${newMessage.channel.url} (\`${newMessage.id}\`)`;
  } else if (oldMessage.flags.has('SuppressEmbeds') !== newMessage.flags.has('SuppressEmbeds')) {
    log.content = `📝 Embeds ${newMessage.flags.has('SuppressEmbeds') ? 'removed from' : 'shown on'} [message](${newMessage.url}) by <@${newMessage.author.id}> in ${newMessage.channel.url} (\`${newMessage.id}\`)`;
    log.embeds = oldMessage.embeds;
  } else if (imageMetadata) {
    let content = `🖼️ [Attachment](${newMessage.url}) by <@${newMessage.author.id}> was edited in ${newMessage.channel.url} (\`${newMessage.id}\`)`;
    if (imageMetadata.spoilerChange) {
      content += `\n🫣 Spoiler was ${imageMetadata.spoilerChange}.`;
    }
    if (imageMetadata.altTextDiff) {
      if (imageMetadata.altTextDiff.length <= 250) {
        content += `\n🧐 Alt text changed:\n\`\`\`diff\n${imageMetadata.altTextDiff}\n\`\`\``;
      } else {
        log.files = [
          new AttachmentBuilder(
            Buffer.from(imageMetadata.altTextDiff),
            { name: 'alt-text.diff' }
          )
        ];
      }
    }

    log.content = content;

    if (imageMetadata.attachment) {
      log.files = log.files || [];
      log.files.push({
        name: imageMetadata.attachment.name || 'image.png',
        attachment: imageMetadata.attachment.url
      });
    }
  } else {
    log.content = `📝 [Message](${newMessage.url}) by <@${newMessage.author.id}> was edited in ${newMessage.channel.url} (\`${newMessage.id}\`)`;
    if (oldMessage.attachments !== newMessage.attachments) {
      log.files = oldMessage.attachments.map(attachment => ({
        name: attachment.name,
        attachment: attachment.url
      }));
    }
    if (newMessage.reference) {
      log.content += `\n💬 Replying to https://discord.com/channels/${newMessage.guildId}/${newMessage.reference.channelId}/${newMessage.reference.messageId} (\`${newMessage.reference.messageId}\`)`;
    };
    if (diff.length <= 250) {
      if (diff) {
        log.content += `\n\`\`\`diff\n${diff}\n\`\`\``;
      } else {
        log.content += `\n\`\`\`[No Content]\`\`\``;
      }
    } else {
      log.files = log.files.concat([
        new AttachmentBuilder(
          Buffer.from(diff),
          { name: 'message.diff' }
        )
      ]);
    }
  }
  await logChannel.send(log);
};

const deletedMessage = async (message) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  if (
    message.partial ||
    message.channel instanceof DMChannel ||
    message.channel.id === config.modChannelId ||
    message.channel.id === config.adminChannelId ||
    message.channel.id === config.logChannelId ||
    message.channel.id === config.starboardChannelId
  ) {
    return;
  }

  let log = {
    content: `🗑 [${message.messageSnapshots.first() ? 'Forwarded ' : ''}Message](${message.url}) by <@${message.author.id}> was deleted in ${message.channel.url} (\`${message.id}\`)`,
    allowedMentions: { parse: [] }
  };
  const attachments = message.messageSnapshots.first() ? message.messageSnapshots.first().attachments : message.attachments;
  if (attachments) {
    log.files = attachments.map(attachment => ({
      name: attachment.name,
      attachment: attachment.url
    }));
  }

  let content = message.content.replace(/```/g, "\\`\\`\\`");

  if (message.messageSnapshots.first()) {
      content = "↱ Forwarded message:\n" + message.messageSnapshots.first().content;
  } else if (message.poll) {
    let poll = message.poll;
    content = `[Poll]\n\n${poll.question.text}`
    let answers = poll.answers.map(answer => answer);
    for (let i = 0; i < answers.length; i++) {
      content += `\n${poll.allowMultiselect ? "☐" : "◯"} `;
      if (answers[i].emoji) {
        if (answers[i].emoji && answers[i].emoji.id) {
          content += `:${answers[i].emoji.name}: `;
        } else if (answers[i].emoji) {
          content += answers[i].emoji.name + " ";
        } 
      }
      content += answers[i].text;
    }
    if (poll.resultsFinalized) {
      content += `\nPoll closed`;
    } else {
      content += `\nPoll open`;
    }
  } else if (message.embeds[0] && message.type == MessageType.PollResult) {
    embed = message.embeds[0].data;
    content = `[Poll Result]\n\n"${embed.fields[0].value}" results:\nTotal votes: ${embed.fields[2].value}`;
    if (embed.fields[6]) {
      content += `:${embed.fields[6].value}: `;
    } else if (embed.fields[5]) {
      content += embed.fields[5].value + " ";
    }
    if (embed.fields[3]) {
      content += `\nWinner: "${embed.fields[4].value}" with ${embed.fields[1].value} votes`;
    } else {
      if (embed.fields[2].value > 0) {
        content += `\nThe results were tied`;
      } else {
        content += `\nThere was no winner`;
      }
    }
  } else if (message.system) {
    content = "[" + stringifyMessageContent(message) + "]";
  } else {
    if (message.reference) {
      log.content += `\n💬 Replying to https://discord.com/channels/${message.guildId}/${message.reference.channelId}/${message.reference.messageId} (\`${message.reference.messageId}\`)`;
    };
  };

  if (content.length <= 250) {
    log.content += `\n\`\`\`\n${content}\n\`\`\``;
  } else {
    log.files = log.files.concat([
      new AttachmentBuilder(
        Buffer.from(content),
        { name: 'message.txt' }
      )
    ]);
  }

  await logChannel.send(log);
};

const closedThread = async (thread) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  await logChannel.send({
    content: `🧵 Thread <#${thread.id}> in <#${thread.parentId}> by <@${thread.ownerId}> was closed`,
    allowedMentions: { parse: [] }
  });
}

const createdThread = async (thread) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  if (thread.ownerId == client.user.id) return;
  await logChannel.send({
    content: `🧵 Thread <#${thread.id}> was created in <#${thread.parentId}> by <@${thread.ownerId}>`,
    allowedMentions: { parse: [] }
  });
}

const deletedThread = async (thread) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  await logChannel.send({
    content: `🧵 Thread **${thread.name}** in <#${thread.parentId}> by <@${thread.ownerId}> was deleted`,
    allowedMentions: { parse: [] }
  });
}

const onReactionRemove = async (reaction, user) => {
  const logChannel = await client.channels.fetch(config.logChannelId);
  await reaction.fetch();

  let log = {
    content: `🔬 `,
    allowedMentions: { parse: [] }
  };

  if (reaction.emoji.id) {
    if (reaction.emoji.guildId === reaction.message.guild.id) {
      log.content += `<:${reaction.emoji.name}:${reaction.emoji.id}>`;
    } else {
      log.content += `[${reaction.emoji.name}](https://cdn.discordapp.com/emojis/${reaction.emoji.id}.gif?size=48&animated=${reaction.emoji.animated}&name=${reaction.emoji.name})`;
    }
  } else {
    log.content += reaction.emoji.name;
  }

  log.content += ` was unreacted from [Message](${reaction.message.url}) by <@${user.id}> in ${reaction.message.channel.url}`;

  await logChannel.send(log);
}

const onReactionRemovedByModerator = async (reaction) => {
  const logChannel = await client.channels.fetch(config.logChannelId);
  await reaction.fetch();

  let log = {
    content: `🦠 `,
    allowedMentions: { parse: [] }
  };

  if (reaction.emoji.id) {
    if (reaction.emoji.guildId === reaction.message.guild.id) {
      log.content += `<:${reaction.emoji.name}:${reaction.emoji.id}>`;
    } else {
      log.content += `[${reaction.emoji.name}](https://cdn.discordapp.com/emojis/${reaction.emoji.id}.gif?size=48&animated=${reaction.emoji.animated}&name=${reaction.emoji.name})`;
    }
  } else {
    log.content += reaction.emoji.name;
  }

  log.content += ` reaction was removed from [Message](${reaction.message.url}) by moderators in ${reaction.message.channel.url}`;

  await logChannel.send(log);
}

const onAllReactionsRemovedByModerator = async (message) => {
  const logChannel = await client.channels.fetch(config.logChannelId);
  await message.fetch();

  let log = {
    content: `🧼 All reactions removed from [Message](${message.url}) by moderators in ${message.channel.url}`,
    allowedMentions: { parse: [] }
  };

  await logChannel.send(log);
}

const purgedMessages = async (messages, channelUrl) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  let deletedMessages = '';
  messages.reverse().forEach(message => {
    deletedMessages += `${message.author.tag} said:\n${(message.messageSnapshots.first() ? "↱ Forwarded message:\n" + message.messageSnapshots.first().content : message.content) || '[No Content]'}\n\n`;
  });

  let log = {
    content: `🗑 \`/purge\` was used in ${channelUrl}`,
    allowedMentions: { parse: [] }
  };
  if (deletedMessages.length <= 250) {
    log.content += `\n\`\`\`\n${deletedMessages}\n\`\`\``;
  } else {
    log.files = [
      new AttachmentBuilder(
        Buffer.from(deletedMessages),
        { name: 'message.txt' }
      )
    ];
  }

  await logChannel.send(log);
}

const newHashedImage = async (attachment, hash, interactionAuthor) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  await logChannel.send({
    content: `🖼️ ${interactionAuthor.tag} hashed a new image with hash \`${hash}\``,
    allowedMentions: { parse: [] },
    files: [{
        attachment: attachment,
        name: "SPOILER_newlyHashedAttachment.png"
      }]
  });
}

const removeHashedImage = async (attachmentData, interactionAuthor) => {
  const logChannel = await client.channels.fetch(config.logChannelId);
  const { hash, buffer } = attachmentData;

  await logChannel.send({
    content: `🖼️ ${interactionAuthor.tag} removed image \`${hash}\` from hashes`,
    allowedMentions: { parse: [] },
    files: [{
        attachment: buffer,
        name: "SPOILER_removedHash.png",
      }]
  });
}

const deleteHashedImage = async (flagged, message) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  let deleteResponse = `🗑 Message from ${message.author.tag} was deleted in <#${message.channel.id}> due to matching hashed images:`;
  const attachments = flagged.map((attachment, i) => {
    const { flaggedAttachment, flaggedId, similarity } = attachment;

    deleteResponse += '\n- ' + `Attachment ${i+1} matched hash ID ${flaggedId} by ${similarity}%`; // additionally, list the confidence of each image (to how much it matches with any hashed image)
    return { attachment: flaggedAttachment, name: `SPOILER_removed_by_${flaggedId}.png` };
  });

  await logChannel.send({
    content: deleteResponse,
    allowedMentions: { parse: [] },
    files: attachments
  });
}

const gameNightPing = async (games, interaction) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  await logChannel.send({
    content: `🎮 <@${interaction.user.id}> pinged the following games for game night:` + '\n\n' + `${games.map(game => `**${game}**`).join('\n')}`,
    allowedMentions: { parse: [] }
  });
}

const voiceChat = async (oldState, newState) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  let log = {
    allowedMentions: { parse: [] }
  };
  if (oldState.channelId !== newState.channelId) {
    if (oldState.channelId) {
      log.content = (`🔊 <@${oldState.member.user.id}> left voice channel <#${oldState.channel.id}>`);
    }
    if (newState.channelId) {
      log.content = (`🔊 <@${newState.member.user.id}> joined voice channel <#${newState.channel.id}>`);
    }
  } else if (oldState.streaming !== newState.streaming) {
    if (newState.streaming) {
      log.content = (`🖥 <@${newState.member.user.id}> started screensharing in <#${newState.channel.id}>`);
    } else {
      log.content = (`🖥 <@${newState.member.user.id}> stopped screensharing in <#${newState.channel.id}>`);
    }
  } else if (oldState.selfMute !== newState.selfMute) {
    if (newState.selfMute) {
      log.content = (`🎙 <@${newState.member.user.id}> turned off microphone in <#${newState.channel.id}>`);
    } else {
      log.content = (`🎙 <@${newState.member.user.id}> turned on microphone in <#${newState.channel.id}>`);
    }
  } else if (oldState.selfDeaf !== newState.selfDeaf) {
    if (newState.selfDeaf) {
      log.content = (`🎧 <@${newState.member.user.id}> deafened in <#${newState.channel.id}>`);
    } else {
      log.content = (`🎧 <@${newState.member.user.id}> un-deafened in <#${newState.channel.id}>`);
    }
  } else {
    return;
  }

  await logChannel.send(log);
}

const userJoin = async (member, oldInvites) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  member.guild.invites.fetch().then(newInvites => {
    const matchingInvites = [...newInvites.values()].filter(i => {
      const old = oldInvites.get(i.code);
      return old && i.uses > old.uses;
    });

    let invitestring = ""
    if (matchingInvites[0]) {
      invitestring = "\n🏷️ Invites incremented:"
      for (let i = 0; i < matchingInvites.length; i++) {
        const invite = matchingInvites[i];
        invitestring += ` \`${invite.code}\` by <@${invite.inviterId}>, ${invite.uses} use(s)${i == matchingInvites.length-1 ? "" : ","}`
      }
    }

    if (matchingInvites[0]) {
      logChannel.send({
        content: `👤 <@${member.user.id}> joined the server${invitestring}`,
        allowedMentions: { parse: [] }
      });
    } else {
      logChannel.send({
        content: `👤 <@${member.user.id}> joined the server from an unknown invite`,
        allowedMentions: { parse: [] }
      });
    };
  });
};

const userLeave = async (member) => {
  const logChannel = await client.channels.fetch(config.logChannelId);

  await logChannel.send({
    content: `👤 <@${member.user.id}> left the server`,
    allowedMentions: { parse: [] }
  });
};

const auditLogs = async (auditLog) => {
  let unimportantLog = '';
  let importantLog = '';
  let webhookLog = '';

  switch (auditLog.action) {
    case AuditLogEvent.MemberBanAdd:
      importantLog = `🔨 <@${auditLog.targetId}> was banned by <@${auditLog.executorId}> because: ${auditLog.reason || '???'}`;
      webhookLog = `<@${auditLog.targetId}> (${auditLog.targetId} / ${auditLog.target?.username}) was banned by ${auditLog.executor?.username} (${auditLog.executorId}) because: ${auditLog.reason || '???'}`;
      break;
    case AuditLogEvent.MemberBanRemove:
      importantLog = `🔨 <@${auditLog.targetId}> was unbanned by <@${auditLog.executorId}>`;
      break;
    case AuditLogEvent.MemberKick:
      importantLog = `👢 <@${auditLog.targetId}> was kicked by <@${auditLog.executorId}> because: ${auditLog.reason || '???'}`;
      break;
    case AuditLogEvent.MemberUpdate:
      const timeoutInfo = auditLog.changes.find(i => i.key === 'communication_disabled_until');
      if (timeoutInfo) {
        if (timeoutInfo.new) {
          const expiresUnixSeconds = Math.round(Date.parse(timeoutInfo.new) / 1000);
          const durationMinutes = Math.round((expiresUnixSeconds - Date.now() / 1000) / 60);
          importantLog = `⏲️ <@${auditLog.targetId}> was timed out by <@${auditLog.executorId}> until <t:${expiresUnixSeconds}:f> (${durationMinutes} minutes) because: ${auditLog.reason || '???'}`;
        } else {
          importantLog = `⏲️ <@${auditLog.targetId}> was untimed out by <@${auditLog.executorId}>`;
        }
      }
      break;
    case AuditLogEvent.InviteCreate:
      unimportantLog = `🔗 <@${auditLog.executorId}> created a${auditLog.target.temporary ? ' temporary' : 'n'} invite \`${auditLog.target.code}\` with ${
        auditLog.target.maxUses === 0 ? 'no limit' : `${auditLog.target.maxUses} max use(s)`} and ${
        auditLog.target.maxAge === 0 ? 'no expiration' : `expires in ${
          auditLog.target.maxAge < 86400 ? `${
            auditLog.target.maxAge < 3600 ? `${
              auditLog.target.maxAge / 60} minute(s)` : `${
            auditLog.target.maxAge / 3600} hour(s)`}` : `${
          auditLog.target.maxAge / 86400} day(s)`}`
        }`;
      break;
    case AuditLogEvent.InviteDelete:
      unimportantLog = `🔗 <@${auditLog.executorId}> deleted an invite \`${auditLog.target.code}\``;
      break;
  }

  if (importantLog) {
    const channel = await client.channels.fetch(config.modChannelId);
    await channel.send({
      content: importantLog,
      allowedMentions: {
        parse: []
      }
    });
  }

  if (unimportantLog) {
    const channel = await client.channels.fetch(config.logChannelId);
    await channel.send({
      content: unimportantLog,
      allowedMentions: {
        parse: []
      }
    });
  }

  if (webhookLog && config.majorOffensesSignalingService) {
    await fetch(config.majorOffensesSignalingService, {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        content: webhookLog,
        allowed_mentions: { parse: [] }
      })
    });
  }
};

module.exports = {
  editedMessage,
  deletedMessage,
  closedThread,
  createdThread,
  deletedThread,
  onReactionRemove,
  onReactionRemovedByModerator,
  onAllReactionsRemovedByModerator,
  purgedMessages,
  voiceChat,
  userJoin,
  userLeave,
  auditLogs,
  newHashedImage,
  deleteHashedImage,
  removeHashedImage,
  gameNightPing
};
