const client = require('../client.js');
const db = require('../db.js');
const { gameNightPing } = require('./logging.js');

async function runComponent(interaction) {
  const gamesToPing = interaction.values;

  const usersToPing = db.prepare(`
    SELECT userId, games FROM gameNightPings
    WHERE ${gamesToPing.map(() => `instr(',' || games || ',', ',' || ? || ',') > 0`).join(' OR ')}
  `).all(...gamesToPing);

  for (const userData of usersToPing) {
    const user = await client.users.fetch(userData.userId);
    await user.send(
      "You're receiving a game night DM because you've enabled DMs for one or more of the following games for game night:\n\n"
      + gamesToPing.join('\n- ')
      + '\n\n'
      + `You receive DMs for these games: \`${userData.games.replaceAll(/^,|,$/g, "")}\``
      + '\nIf you want to stop receving DMs, use `/togglegame`'
    )
  }
  gameNightPing(gamesToPing, interaction);
  await interaction.message.delete();
}

module.exports = {
  runComponent
};