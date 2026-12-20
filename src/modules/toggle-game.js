const { MessageFlags } = require('discord.js');
const db = require('../db.js');

const toggleGame = async (interaction) => {
  const game = interaction.options.getString("game");

  const gamesAlreadyPresent = db.prepare(`
    SELECT games FROM gameNightPings
    WHERE userId = ?
  `).get(interaction.user.id)?.games ?? "";
  const gamesArray = gamesAlreadyPresent.split(',');

  if (gamesArray.includes(game)) {
    gamesArray.splice(gamesArray.indexOf(game), 1);
    db.prepare(`
      UPDATE gameNightPings
      SET games = ?
      WHERE userId = ?
    `).run(gamesArray.join(','), interaction.user.id);

    await interaction.reply({
      content: `Successfully disabled DMs for ${game}` + "\nYou will not receive DMs for this game if it's included next game night ping.",
      flags: MessageFlags.Ephemeral
    });
  } else {
    db.prepare(`
      INSERT INTO gameNightPings (userId, games)
      VALUES (?, ?)
      ON CONFLICT(userId) DO UPDATE
      SET games = games || ',' || excluded.games
    `).run(interaction.user.id, game);

    await interaction.reply({
      content: `Successfully enabled DMs for ${game}` + "\nYou will be DM'd next time a game night ping is issued for this game.",
      flags: MessageFlags.Ephemeral
    });
  }
};

module.exports = {
  toggleGame
};