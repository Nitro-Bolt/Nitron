const {
    REST,
    Routes,
    SlashCommandBuilder,
    ContextMenuCommandBuilder,
    ApplicationCommandType,
    PermissionFlagsBits,
    InteractionContextType,
    ApplicationIntegrationType
} = require('discord.js');

const {
    applicationId,
    token
} = process.env;

const commands = [
    new SlashCommandBuilder()
        .setName('contactmods')
        .setDescription('Contact moderators without posting a public message (previously /pingmods)')
        .addStringOption(option => option
            .setName('topic')
            .setDescription('What are you contacting us about?')
            .setMaxLength(50)
            .setRequired(true)
        )
        .addStringOption(option => option
            .setName('information')
            .setDescription('Give us information on why you are contacting us.')
            .setMaxLength(1000)
            .setRequired(true)
        )
        .setContexts(InteractionContextType.Guild),
    new SlashCommandBuilder()
        .setName('hashimages')
        .setDescription('View or add images to the set of hashed images')
        .addAttachmentOption(option => option
            .setName('adding')
            .setDescription('Are you adding an image?')
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild),
    new SlashCommandBuilder()
        .setName('gamenight')
        .setDescription('Ping all users who enabled pings for these game night games')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild),
    new SlashCommandBuilder()
        .setName('togglegame')
        .setDescription('Enable or disable DMs for a game night game when pings go out')
        .addStringOption(option =>
            option
                .setName("game")
                .setDescription("Game to receive DMs for")
                .setRequired(true)
                .addChoices(
                    {name: "Among Us", value: "Among Us"},
                    {name: "scribbl.io", value: "scribbl.io"},
                    {name: "Gartic Phone", value: "Gartic Phone"},
                    {name: "Minecraft", value: "Minecraft"},
                    {name: "UNO", value: "UNO"}
                )
        )
        .setContexts(InteractionContextType.Guild),
    new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Timeout a user')
        .addUserOption(option => option
            .setName('user')
            .setDescription('The user to timeout')
            .setRequired(true)
        )
        .addIntegerOption(option => option
            .setName('time')
            .setDescription('Amount of time the user is timed out for')
            .addChoices(
                { name: '1 minute', value: 1 },
                { name: '5 minutes', value: 5 },
                { name: '10 minutes', value: 10 },
                { name: '30 minutes', value: 30 },
                { name: '1 hour', value: 60 },
                { name: '6 hours', value: 360 },
                { name: '12 hours', value: 720 },
                { name: '1 day', value: 1440 },
                { name: '2 days', value: 2880 },
                { name: '3 days', value: 4320 },
                { name: '1 week', value: 10080 }
            )
            .setRequired(true)
        )
        .addStringOption(option => option
            .setName('reason')
            .setDescription('Reason why timeout is being applied')
            .setMinLength(4)
            .setMaxLength(1000)
            .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild),
    new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Purge messages in the current channel')
        .addIntegerOption(option => option
            .setName('amount')
            .setDescription('Amount of messages to purge')
            .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setContexts(InteractionContextType.Guild),
    new SlashCommandBuilder()
        .setName('closethread')
        .setDescription('Locks and closes a thread')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setContexts(InteractionContextType.Guild),
    new SlashCommandBuilder()
        .setName('botdm')
        .setDescription('Send a DM as the bot')
        .addUserOption(option => option
            .setName('user')
            .setDescription('The user to message')
            .setRequired(true)
        )
        .addStringOption(option => option
            .setName('message')
            .setDescription('What to send them')
            .setMinLength(5)
            .setMaxLength(1000)
            .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild),
    new SlashCommandBuilder()
        .setName('mutedm')
        .setDescription('Temporarily ignore DMs from a specific user')
        .addUserOption(option => option
            .setName('user')
            .setDescription('The user to ignore')
            .setRequired(true)
        )
        .addIntegerOption(option => option
            .setName('time')
            .setDescription('How long to ignore DMs for')
            .addChoices(
                { name: '0 seconds (unmutes)', value: 0 },
                { name: '1 day', value: 1440 },
                { name: '2 days', value: 2880 },
                { name: '3 days', value: 4320 },
                { name: '1 week', value: 10080 }
            )
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setContexts(InteractionContextType.Guild),
    /*
    new SlashCommandBuilder()
        .setName('slowmode')
        .setDescription('Set slowmode in the current channel')
        .addBooleanOption(option => option
            .setName('state')
            .setDescription('Whether or not slowmode is enabled')
            .setRequired(true)
        )
        .addStringOption(option => option
            .setName('time')
            .setDescription('Amount of time slowmode is set to')
            .addChoices(
                { name: '5 seconds', value: '5' },
                { name: '10 seconds', value: '10' },
                { name: '15 seconds', value: '15' },
                { name: '30 seconds', value: '30' },
                { name: '1 minute', value: '60' },
                { name: '2 minutes', value: '120' },
                { name: '5 minutes', value: '300' },
                { name: '10 minutes', value: '600' },
                { name: '15 minutes', value: '900' },
                { name: '30 minutes', value: '1800' },
                { name: '1 hour', value: '3600' },
                { name: '2 hours', value: '7200' },
                { name: '6 hours', value: '21600' },
                { name: 'freeze', value: 'freeze' }
            )
        )
        .addStringOption(option => option
            .setName('reason')
            .setDescription('Reason why slowmode is being applied')
            .setMaxLength(1000)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setContexts(InteractionContextType.Guild),
    */
    new ContextMenuCommandBuilder()
        .setName('Report User')
        .setType(ApplicationCommandType.User)
        .setContexts(InteractionContextType.Guild),
    new ContextMenuCommandBuilder()
        .setName('Report Message')
        .setType(ApplicationCommandType.Message)
        .setContexts(InteractionContextType.Guild),
    new ContextMenuCommandBuilder()
        .setName('Thread owner: Pin')
        .setType(ApplicationCommandType.Message)
        .setContexts(InteractionContextType.Guild),
    new ContextMenuCommandBuilder()
        .setName('Thread owner: Unpin')
        .setType(ApplicationCommandType.Message)
        .setContexts(InteractionContextType.Guild)
].map(i => {
    if (i.contexts?.length === 1 && i.contexts[0] === InteractionContextType.Guild) {
        // We can assume that we also want the integration type to be for Guilds only
        i.setIntegrationTypes(ApplicationIntegrationType.GuildInstall);
    }
    return i;
});

const run = async () => {
    const rest = new REST().setToken(token);
    await rest.put(
        Routes.applicationCommands(applicationId),
        {
            body: [] // Delete all existing commands
        }
    );
    await rest.put(
        Routes.applicationCommands(applicationId),
        {
            body: commands // Update the commands
        }
    );
};

run()
    .then(() => {
        console.log('Done');
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
