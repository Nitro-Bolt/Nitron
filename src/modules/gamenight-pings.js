const { MessageFlags, StringSelectMenuBuilder, ContainerBuilder, TextDisplayBuilder, ActionRowBuilder } = require('discord.js');
const db = require('../db.js');

db.prepare(`
  CREATE TABLE IF NOT EXISTS gameNightPings (
    userId TEXT PRIMARY KEY,
    games TEXT NOT NULL
  )
`).run();

const pingGameNight = async (interaction) => {
  if (interaction.channel.id !== process.env.modChannelId) {
    return interaction.reply({
      content: `This command can only be used in <#${process.env.modChannelId}>`,
      flags: MessageFlags.Ephemeral
    });
  }

  const gameSelectComponent = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder()
        .setContent("Choose games to ping for game night. All selected games will DM all users who want pings for those games.")
    )
    .addActionRowComponents(
      new ActionRowBuilder()
        .addComponents(
          new StringSelectMenuBuilder()
            .addOptions(
              {
                label: "Among Us",
                value: "Among Us"
              },
              {
                label: "scribbl.io",
                value: "scribbl.io"
              },
              {
                label: "Gartic Phone",
                value: "Gartic Phone"
              },
              {
                label: "Minecraft",
                value: "Minecraft"
              },
              {
                label: "UNO",
                value: "UNO"
              }
            )
            .setMaxValues(5) // remember to update this with the amount of games; must be equal to however many are present
            .setMinValues(1) // ^^ additionally, remember to add it to register-commands (line 52)
            .setCustomId("ping-games")
        )
    )

  await interaction.reply({
    components: [gameSelectComponent],
    flags: MessageFlags.IsComponentsV2
  });
};

module.exports = {
  pingGameNight
};