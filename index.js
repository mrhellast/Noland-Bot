const { Client, GatewayIntentBits, ChannelType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const fs = require('fs');
const path = require('path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

const TOKEN = process.env.DISCORD_TOKEN;
const SINS_FILE = path.join(__dirname, 'sins.json');
const REWARD_INTERVAL = 600000;
const TARGET_CATEGORY = "╭➤ ────୨ Genel ৎ────";
const ELITE_ROLE_ID = "1430965025945817179";
const GIF_ROLE_ID = "1437953673312342188";
const ANNOUNCEMENT_CHANNEL_ID = "1444299509063749854";
const MARKET_CHANNEL_ID = "1444289411129933884";

let activeUsers = new Set();
let sins = {};

if (fs.existsSync(SINS_FILE)) {
    try {
        sins = JSON.parse(fs.readFileSync(SINS_FILE, 'utf8'));
    } catch (err) {
        console.error("sins.json okuma hatasi:", err);
        sins = {};
    }
}

function saveSins() {
    try {
        fs.writeFileSync(SINS_FILE, JSON.stringify(sins, null, 2));
    } catch (err) {
        console.error("sins.json kaydetme hatasi:", err);
    }
}

client.once('ready', () => {
    console.log(`${client.user.tag} olarak giris yapildi`);
    setInterval(giveSinPoint, REWARD_INTERVAL);
});

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    const channel = message.channel;
    const category = channel.parent;
    if (category && category.name === TARGET_CATEGORY) {
        activeUsers.add(message.author.id);
    }

    if (message.content.startsWith('!')) {
        const args = message.content.slice(1).trim().split(/ +/);
        const command = args.shift().toLowerCase();

        if (command === 'sin' || command === 'günah') {
            const balance = sins[message.author.id] || 0;
            await message.reply(`**${balance} SIN** puanin var.`);
        } else if (command === 'market') {
            if (message.member.permissions.has('Administrator')) {
                await postMarketHud(message.guild);
            }
        }
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;
    
    if (interaction.channel.id !== MARKET_CHANNEL_ID) {
        return interaction.reply({ content: `Satin alma islemleri sadece <#${MARKET_CHANNEL_ID}> kanalinda yapilabilir.`, ephemeral: true });
    }

    const userId = interaction.user.id;
    const userSin = sins[userId] || 0;
    const member = interaction.member;

    if (interaction.customId === 'buy_elite') {
        const cost = 10;
        if (userSin < cost) {
            return interaction.reply({ content: `${cost} SIN gerekiyor. Sende ${userSin} SIN var.`, ephemeral: true });
        }
        const role = interaction.guild.roles.cache.get(ELITE_ROLE_ID);
        if (!role) {
            return interaction.reply({ content: "Hata: Elite Role bulunamadi.", ephemeral: true });
        }
        try {
            await member.roles.add(role);
            sins[userId] -= cost;
            saveSins();
            await interaction.reply({ content: `Satin alma basarili! Elite Role aldin. (-${cost} SIN)`, ephemeral: true });
        } catch (err) {
            await interaction.reply({ content: "Rol eklenemedi.", ephemeral: true });
        }
    } else if (interaction.customId === 'buy_gif') {
        const cost = 20;
        if (userSin < cost) {
            return interaction.reply({ content: `${cost} SIN gerekiyor. Sende ${userSin} SIN var.`, ephemeral: true });
        }
        const role = interaction.guild.roles.cache.get(GIF_ROLE_ID);
        if (!role) {
            return interaction.reply({ content: "Hata: GIF rolu bulunamadi.", ephemeral: true });
        }
        try {
            await member.roles.add(role);
            sins[userId] -= cost;
            saveSins();
            await interaction.reply({ content: `Satin alma basarili! GIF izni aldin. (-${cost} SIN)`, ephemeral: true });
        } catch (err) {
            await interaction.reply({ content: "Rol eklenemedi.", ephemeral: true });
        }
    } else if (interaction.customId === 'buy_nickname') {
        const cost = 25;
        if (userSin < cost) {
            return interaction.reply({ content: `${cost} SIN gerekiyor. Sende ${userSin} SIN var.`, ephemeral: true });
        }
        const role = interaction.guild.roles.cache.find(r => r.name === "Nickname Access");
        if (!role) {
            return interaction.reply({ content: "Hata: 'Nickname Access' rolu bulunamadi.", ephemeral: true });
        }
        try {
            await member.roles.add(role);
            sins[userId] -= cost;
            saveSins();
            await interaction.reply({ content: `Satin alma basarili! Ozel takma ad izni aldin. (-${cost} SIN)`, ephemeral: true });
        } catch (err) {
            await interaction.reply({ content: "Izin verilemedi.", ephemeral: true });
        }
    }
});

async function giveSinPoint() {
    console.log("SIN puan dagitimi yapiliyor...");

    for (const guild of client.guilds.cache.values()) {
        const candidates = new Set(activeUsers);

        const targetCategory = guild.channels.cache.find(c => c.type === ChannelType.GuildCategory && c.name === TARGET_CATEGORY);

        if (targetCategory) {
            guild.channels.cache.forEach(channel => {
                if (channel.type === ChannelType.GuildVoice && channel.parentId === targetCategory.id) {
                    if (channel.members.size > 0) {
                        channel.members.forEach(member => {
                            if (!member.user.bot) {
                                candidates.add(member.id);
                            }
                        });
                    }
                }
            });
        }

        const validCandidates = [];
        for (const userId of candidates) {
            try {
                const member = await guild.members.fetch(userId).catch(() => null);
                if (member) validCandidates.push(userId);
            } catch (e) {}
        }

        if (validCandidates.length === 0) {
            console.log("Aday bulunamadi, puan verilmedi.");
            activeUsers.clear();
            return;
        }

        const winnerId = validCandidates[Math.floor(Math.random() * validCandidates.length)];
        if (!sins[winnerId]) sins[winnerId] = 0;
        sins[winnerId] += 1;
        saveSins();
        console.log(`${winnerId} kullanicisina 1 SIN verildi`);

        const announcementChannel = guild.channels.cache.get(ANNOUNCEMENT_CHANNEL_ID);
        if (announcementChannel) {
            const embed = new EmbedBuilder()
                .setColor(0x9b59b6)
                .setTitle('SIN Puan Kazanildi!')
                .setDescription(`<@${winnerId}> aktif oldugu icin **1 SIN** kazandi!`)
                .addFields({ name: 'Yeni Bakiye', value: `${sins[winnerId]} SIN`, inline: true })
                .setTimestamp();
            await announcementChannel.send({ embeds: [embed] }).catch(err => console.error("Duyuru gonderilemedi:", err));
            console.log("Duyuru gonderildi!");
        } else {
            console.log("Duyuru kanali bulunamadi!");
        }
    }

    activeUsers.clear();
}

async function postMarketHud(guild) {
    if (!guild) return;
    const channel = guild.channels.cache.get(MARKET_CHANNEL_ID);
    if (!channel) return;

    const embed = new EmbedBuilder()
        .setColor(0xe74c3c)
        .setTitle('╭➤ ────୨ Market ৎ────')
        .setDescription('SIN Marketine hosgeldin! Satin almak icin asagidaki butonlari kullan.')
        .addFields(
            { name: '10 SIN', value: 'Elite Role', inline: true },
            { name: '20 SIN', value: 'GIF Izni', inline: true },
            { name: '25 SIN', value: 'Ozel Takma Ad', inline: true }
        )
        .setFooter({ text: 'Satin almak icin bir butona tikla' })
        .setTimestamp();

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('buy_elite')
                .setLabel('Elite Role (10 SIN)')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('buy_gif')
                .setLabel('GIF Izni (20 SIN)')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('buy_nickname')
                .setLabel('Takma Ad (25 SIN)')
                .setStyle(ButtonStyle.Secondary)
        );

    await channel.send({ embeds: [embed], components: [row] }).catch(err => console.error("Market HUD gonderilemedi:", err));
}

client.login(TOKEN);
