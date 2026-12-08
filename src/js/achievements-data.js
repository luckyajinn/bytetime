// Achievement list. Each achievement unlocks once and sends the player an email.
// cond: every key must be met. See tests/achievements-check.mjs for the allowed keys.
//
// Recurring senders:
//   ByteTime Support          polite helpdesk, earnest, a little baffled by its own OS
//   Dot (next door)           warm neighbor, hears your fan through the wall, has a cat named Biscuit
//   Gus (Network Admin)       terse admin for the block's network, watches the traffic graph, signs "Gus."
//   Pip (OS Team)             cheerful OS developer who names the versions after sweets, always snacking
//   Rex (across the street)   competitive rival neighbor, always "slightly ahead", never actually ahead
import { KB, MB, GB } from './data.js';

const TB = GB * 1024;
const PB = TB * 1024;
const EB = PB * 1024;
const ZB = EB * 1024;
const YB = ZB * 1024;
const RB = YB * 1024;
const QB = RB * 1024;
const HOUR = 3600;

const SUP = 'ByteTime Support';
const DOT = 'Dot (next door)';
const GUS = 'Gus (Network Admin)';
const PIP = 'Pip (OS Team)';
const REX = 'Rex (across the street)';

export const ACHIEVEMENT_CATEGORIES = {
  bytes: 'Data processed',
  rate: 'Output',
  clicks: 'Clicking',
  programs: 'Programs',
  upgrades: 'Upgrades',
  prestige: 'Reinstalls and upgrades',
  apps: 'Apps and habits',
  secret: 'Secret',
};

function ach(id, cat, name, desc, cond, from, subject, body, hidden = false) {
  return { id, cat, name, desc, cond, hidden, mail: { from, subject, body } };
}

export const ACHIEVEMENTS = [
  // ------------------------------------------------------------ Data processed
  ach('bytes_1kb', 'bytes', 'Short Story', 'Process 1 KB of data in total.', { totalLifetime: KB },
    SUP, 'Your first achievement', [
      'You have earned an achievement. Each one is confirmed by email, like this.',
      'Each achievement makes every program 1% faster. For reference, 1 KB is about half a page of plain text.',
    ]),
  ach('bytes_1mb', 'bytes', 'Almost a Floppy', 'Process 1 MB of data in total.', { totalLifetime: MB },
    DOT, 'a whole megabyte', [
      "Support sent the street a newsletter about somebody reaching a megabyte. They didn't say who, but I can hear your fan through the wall.",
      'Well done. Biscuit sits by that wall now. I think she likes the hum.',
    ]),
  ach('bytes_1gb', 'bytes', 'Gigabite', 'Process 1 GB of data in total.', { totalLifetime: GB },
    PIP, 'Thank you for the cake', [
      "Hi, I'm Pip from the ByteTime OS team. I'm the one who names the versions after sweets.",
      "Your machine passed 1 GB on our dashboard. I'd promised the office a cake for the first one to do it, so thanks. It was lemon.",
    ]),
  ach('bytes_1tb', 'bytes', 'Tera Misu', 'Process 1 TB of data in total.', { totalLifetime: TB },
    PIP, 'One terabyte', [
      '1 TB is more than 700,000 floppy disks. I worked it out on the whiteboard and nobody has wiped it off yet.',
      'We had tiramisu. The name was right there.',
    ]),
  ach('bytes_1pb', 'bytes', 'Peta Bread', 'Process 1 PB of data in total.', { totalLifetime: PB },
    DOT, 'i baked you something', [
      'A petabyte. I looked it up and the answer was more or less "a lot", which I\'d guessed, because the wall is warm.',
      "I made flatbread and I'm calling it peta bread. It's on your step. Biscuit licked one corner, sorry.",
    ]),
  ach('bytes_1eb', 'bytes', 'Extra Sprinkles', 'Process 1 EB of data in total.', { totalLifetime: EB },
    REX, 'ok, an exabyte', [
      "Dot says you passed an exabyte. Whatever. I'm nearly there. Give it a week.",
    ]),
  ach('bytes_1zb', 'bytes', 'Off the Chart', 'Process 1 ZB of data in total.', { totalLifetime: ZB },
    GUS, 'Graph update', [
      '1 ZB lifetime. My graph tops out below that, so I taped a second sheet above the first.',
      'Tape is holding. Gus.',
    ]),
  ach('bytes_1yb', 'bytes', 'Yotta Lotta Bytes', 'Process 1 YB of data in total.', { totalLifetime: YB },
    PIP, 'One yottabyte', [
      'A yottabyte. When we built the number display, YB was the biggest unit there was, so we stopped there. Then the standards people added two more.',
      'So we added them too. I have ordered a bigger cake, just in case.',
    ]),
  ach('bytes_1rb', 'bytes', 'Ronna Round', 'Process 1 RB of data in total.', { totalLifetime: RB },
    GUS, 'Re: Graph update', [
      '1 RB. Ronnabyte. I had to look it up. It is from 2022.',
      'Third sheet of paper on the graph now. Gus.',
    ]),
  ach('bytes_1qb', 'bytes', 'The Last Prefix', 'Process 1 QB of data in total.', { totalLifetime: QB },
    PIP, 'The biggest unit there is', [
      'A quettabyte. QB is the last unit the number display knows, and there is nothing after quetta, not even on the standards list.',
      'I put eleven candles on the cake, one for each unit from B to QB. The smoke alarm went off at ten.',
    ]),
  ach('bytes_overflow', 'bytes', 'Out of Units', 'Process 1024 QB of data in total.', { totalLifetime: QB * 1024 },
    SUP, 'Unit names exhausted', [
      'The number display has no unit above QB. Your total is past 1024 QB and will be shown in scientific notation from here on.',
      'This is expected behavior. No action is needed.',
    ]),
  // ------------------------------------------------------------ Output
  ach('rate_1kb', 'rate', 'Dial-Up Speed', 'Reach 1 KB/s of output.', { rate: KB },
    DOT, 'is that a modem?', [
      "I heard a whistle through the wall and thought you were dialing in to the internet. It was your fan. It's found a higher note.",
      "Support says that's a kilobyte a second. I liked the old note, but Biscuit prefers this one.",
    ]),
  ach('rate_1mb', 'rate', 'Broadband', 'Reach 1 MB/s of output.', { rate: MB },
    REX, 'heard about your megabyte', [
      "Rex here, from across the street. Dot says you're doing a megabyte a second now. Cute.",
      "Mine does more. I'd tell you how much, but the number moves too fast to read.",
    ]),
  ach('rate_1gb', 'rate', 'Fire Hose', 'Reach 1 GB/s of output.', { rate: GB },
    GUS, 'Your traffic', [
      '1 GB/s out of your address. I put a desk fan on the block router. Paid for it myself.',
      'Stay under 1 TB/s and we have no problem. Gus.',
    ]),
  ach('rate_1tb', 'rate', 'Sugar Rush', 'Reach 1 TB/s of output.', { rate: TB },
    GUS, 'Re: Your traffic', [
      "You're over 1 TB/s. The desk fan now has its own desk fan.",
      "Not angry. I'll be standing next to the router. Gus.",
    ]),
  ach('rate_1pb', 'rate', 'Ludicrous Bitrate', 'Reach 1 PB/s of output.', { rate: PB },
    REX, 'fine', [
      'A petabyte a second. Fine. You can have this one.',
      "My machine's in the shop anyway. Getting a cup holder fitted.",
    ]),
  ach('rate_1eb', 'rate', 'Pink Alert', 'Reach 1 EB/s of output.', { rate: EB },
    PIP, 'Is your machine okay?', [
      "1 EB/s. The monitoring dashboard turned a pink we've never seen before. We're calling it a pink alert.",
      "Nothing's broken on our end. Maybe open a window on yours.",
    ]),

  // ------------------------------------------------------------ Clicking
  ach('clicks_100', 'clicks', 'Warm-Up', 'Click the Process button 100 times.', { clicks: 100 },
    SUP, 'About the Process button', [
      'The Process button has been pressed 100 times.',
      'It is rated for considerably more. Carry on.',
    ]),
  ach('clicks_10000', 'clicks', 'Mouse Marathon', 'Click the Process button 10,000 times.', { clicks: 10000 },
    REX, '10,000 clicks', [
      "Ten thousand clicks. Okay. That's a warm-up for me.",
      'I did mine in one afternoon. Left hand.',
    ]),
  ach('clickbytes_1gb', 'clicks', 'Artisanal Gigabyte', 'Earn 1 GB from clicking the Process button.', { clickBytes: GB },
    PIP, 'Small batch, hand clicked', [
      "1 GB from clicking alone. In sweets that's called handmade, and you charge triple for it.",
      "Can I put it in a paper wrapper and sell it at the farmers market? I'm only half joking.",
    ]),
  ach('clickbytes_1tb', 'clicks', 'Hand-Churned Terabyte', 'Earn 1 TB from clicking the Process button.', { clickBytes: TB },
    GUS, 'Manual traffic', [
      '1 TB from button presses. I checked the logs twice. Every click is a small bump on the graph.',
      'I see the bumps when I close my eyes. Gus.',
    ]),

  // ------------------------------------------------------------ Programs
  ach('textpad_1', 'programs', 'Dear Diary', 'Own 1 Text Pad.', { owned: ['textpad', 1] },
    SUP, 'Text Pad installed', [
      'Your first program is installed. Text Pad produces bytes one keystroke at a time.',
      'Programs keep working when you are not clicking. Each copy you buy adds to your output.',
    ]),
  ach('textpad_100', 'programs', 'Novel by Committee', 'Own 100 Text Pads.', { owned: ['textpad', 100] },
    REX, 'a hundred Text Pads?', [
      'A hundred Text Pads. What are they even writing?',
      'Mine are doing my life story. Chapter one is called Faster Than Yours.',
    ]),
  ach('screensaver_1', 'programs', 'Bounce House', 'Own 1 Screensaver.', { owned: ['screensaver', 1] },
    SUP, 'Screensaver installed', [
      'Your Screensaver is running. Bouncing shapes should not produce data. The numbers go up anyway.',
      'Engineering has closed the ticket as "working as intended".',
    ]),
  ach('screensaver_100', 'programs', 'Do Not Stare', 'Own 100 Screensavers.', { owned: ['screensaver', 100] },
    SUP, 'Advisory: 100 Screensavers', [
      'You are running 100 Screensavers. Some users report drowsiness and a wish to buy a lava lamp.',
      'Both pass. Blink now and then.',
    ]),
  ach('mediaplayer_1', 'programs', 'Elevator Music', 'Own 1 Media Player.', { owned: ['mediaplayer', 1] },
    DOT, 'are you in an elevator?', [
      "Hi again, it's Dot. There's elevator music coming through the wall now. Biscuit, my cat, keeps looking up as if we're about to arrive somewhere.",
      "I'm not complaining. It beats the fan on its own.",
    ]),
  ach('mediaplayer_100', 'programs', 'Skin Collector', 'Own 100 Media Players.', { owned: ['mediaplayer', 100] },
    REX, 'nice player skins', [
      'Saw your hundred Media Players from my porch. Nice skins, I guess.',
      "Mine's a race car with flames. The flames don't make it faster. It was already faster.",
    ]),
  ach('webcrawler_1', 'programs', 'Itsy Bitsy Crawler', 'Own 1 Web Crawler.', { owned: ['webcrawler', 1] },
    GUS, 'Network notice', [
      'This is Gus. I run the network for this block. Somebody started a Web Crawler and my traffic graph twitched.',
      "It was you. I'm watching the graph. Gus.",
    ]),
  ach('webcrawler_100', 'programs', 'Read the Whole Web', 'Own 100 Web Crawlers.', { owned: ['webcrawler', 100] },
    SUP, 'Crawler report', [
      'Your Web Crawlers report that they have read every page on the web.',
      'Summary of findings: one recipe for lemon bars, and the same cat photo four million times.',
    ]),
  ach('compiler_100', 'programs', 'Build Succeeded at Last', 'Own 100 Compilers.', { owned: ['compiler', 100] },
    GUS, 'Build traffic', [
      '100 Compilers. Your outbound traffic is mostly progress bars.',
      "I don't know how a progress bar counts as data. Not asking. Gus.",
    ]),
  ach('serverrack_100', 'programs', 'Standing Room Only', 'Own 100 Server Racks.', { owned: ['serverrack', 100] },
    REX, 'one hundred racks?', [
      "Dot says you've got a hundred Server Racks in there. Where? Do you sleep in the bathtub?",
      "I've got ninety-nine. Going to the store now.",
    ]),
  ach('renderfarm_80', 'programs', 'Ray-Traced Raisins', 'Own 80 Render Farms.', { owned: ['renderfarm', 80] },
    PIP, 'Rendering request', [
      'Eighty Render Farms. Could one of them do a cinnamon bun instead of a teapot? Once, for the team?',
      "We'd look at it over lunch. Full detail, every raisin.",
    ]),
  ach('quantumdrive_1', 'programs', 'Both and Neither', 'Own 1 Quantum Drive.', { owned: ['quantumdrive', 1] },
    SUP, 'Your Quantum Drive is installed (and not installed)', [
      'Your Quantum Drive is installed and not installed until you look at it.',
      'It stores every bit as both 0 and 1, which doubles the data. Our office is currently both open and closed. Call either way.',
    ]),
  ach('quantumdrive_50', 'programs', 'Spooky Bytes at a Distance', 'Own 50 Quantum Drives.', { owned: ['quantumdrive', 50] },
    GUS, 'Something odd', [
      "50 Quantum Drives. The graph shows your traffic before it happens. I've stopped checking the clock.",
      "If you're planning a big day tomorrow, I already know. Gus.",
    ]),
  // ------------------------------------------------------------ programs that arrive with later OS versions
  ach('neuralnet_1', 'programs', 'It Thinks, Therefore', 'Own 1 Neural Net.', { owned: ['neuralnet', 1] },
    PIP, 'your computer guessed my order', [
      'Your Neural Net sent the office a lunch order before any of us were hungry. It got everything right, down to my extra pickles.',
      'Tell it thanks. I suppose it knows.',
    ]),
  ach('fractalengine_1', 'programs', 'Zoom and Enhance', 'Own 1 Fractal Engine.', { owned: ['fractalengine', 1] },
    REX, 'mine zooms further', [
      "I've got a Fractal Engine too. Mine zooms in one level more than yours.",
      "I haven't checked. I don't need to.",
    ]),
  ach('satelliteuplink_1', 'programs', 'Hello From Orbit', 'Own 1 Satellite Uplink.', { owned: ['satelliteuplink', 1] },
    DOT, 'something waved at me', [
      'A light in the sky blinked at me last night, and it seemed friendly about it. I think it was your satellite.',
      'I flashed the porch light back. We kept that up for a while.',
    ]),
  ach('swarmbots_1', 'programs', 'Many Hands', 'Own 1 Swarm Bots.', { owned: ['swarmbots', 1] },
    PIP, 'the bots built a cake', [
      'Your Swarm Bots got bored between packets and built us a seven-layer cake. Each layer was one bot thick.',
      'We ate it. A bit crunchy.',
    ]),
  ach('wormholerouter_1', 'programs', 'Shortcut', 'Own 1 Wormhole Router.', { owned: ['wormholerouter', 1] },
    SUP, 'Your mail arrived early', [
      'Because of your new Wormhole Router, this email reached you before we wrote it. We are writing it now.',
      'Please disregard any spelling mistakes we have not made yet.',
    ]),
  ach('dreamcompiler_1', 'programs', 'Sleep Mode, Upgraded', 'Own 1 Dream Compiler.', { owned: ['dreamcompiler', 1] },
    PIP, 'I dreamed in source code', [
      "I fell asleep near the server room and your Dream Compiler built my dream into a working app. It's a calendar for cats.",
      'It ships next month.',
    ]),
  ach('entropyreverser_1', 'programs', 'Unbroken Eggs', 'Own 1 Entropy Reverser.', { owned: ['entropyreverser', 1] },
    REX, 'my garage is cleaner', [
      'My Entropy Reverser cleaned my whole garage. Put the dust back into the furniture.',
      "Bet yours can't do that.",
    ]),
  ach('realitykernel_1', 'programs', 'Root Access to Everything', 'Own 1 Reality Kernel.', { owned: ['realitykernel', 1] },
    PIP, 'please do not reboot it', [
      'You own a Reality Kernel now. It runs everything, the office coffee machine included. We think it also runs Tuesdays.',
      'If you ever have to restart it, warn us first.',
    ]),
  ach('bigbyte_1', 'programs', 'The First Byte', 'Own The Big Byte.', { owned: ['bigbyte', 1] },
    PIP, 'you found the first byte', [
      "Every byte there has ever been came from the Big Byte, and now it's on your machine.",
      'Thanks for running ByteTime OS all the way through. Kulfi was always my favorite.',
    ]),
  ach('all_1', 'programs', 'Full Install', 'Own at least 1 of every program.', { ownedAll: 1 },
    SUP, 'Program inventory', [
      'You own at least one of every program in the Program Store.',
      'There is no bonus for a complete set. The store team clapped anyway.',
    ]),
  ach('all_25', 'programs', 'Balanced Breakfast', 'Own at least 25 of every program.', { ownedAll: 25 },
    PIP, 'Twenty-five of everything', [
      "25 of everything. That's how I do a buffet table. One of each, then twenty-four more of each.",
    ]),
  ach('all_100', 'programs', 'A Hundred of Everything', 'Own at least 100 of every program.', { ownedAll: 100 },
    DOT, 'a hundred of everything?', [
      "Support told the street you own a hundred of every program there is. I don't know what half of them do, but I know what a hundred of them sounds like through a wall.",
      'I made a cake with every color of sprinkle. Biscuit ate the blue ones and only the blue ones.',
    ]),
  ach('total_500', 'programs', 'Start Menu Overflow', 'Own 500 programs in total.', { ownedTotal: 500 },
    REX, '500 programs, sure', [
      'Five hundred programs. Yeah, my start menu goes down to the floor too.',
      "It's not a competition. If it was, I'd be winning.",
    ]),

  // ------------------------------------------------------------ Upgrades
  ach('upgrades_5', 'upgrades', 'Some Assembly Required', 'Buy 5 upgrades in one install.', { upgrades: 5 },
    SUP, 'Upgrades installed', [
      'You have bought five upgrades from the Control Center.',
      'Leftover screws after installation are normal. Keep them in a jar.',
    ]),
  ach('upgrades_15', 'upgrades', 'Tune-Up Time', 'Buy 15 upgrades in one install.', { upgrades: 15 },
    DOT, 'new sound', [
      "Your fan changed its tune this morning. It used to go whirr. Now there's a second whirr on top, a bit higher.",
      "Support says that's fifteen upgrades. I say it's a duet.",
    ]),
  ach('upgrades_30', 'upgrades', 'Fully Loaded', 'Buy 30 upgrades in one install.', { upgrades: 30 },
    REX, 'thirty upgrades', [
      'Thirty upgrades in one install. Same here. Twenty-nine and a sticker that says Turbo.',
      'The sticker does the most.',
    ]),
  // ------------------------------------------------------------ Reinstalls and upgrades
  ach('reinstall_1', 'prestige', 'Clean Slate', 'Reinstall ByteTime OS once.', { reinstalls: 1 },
    SUP, 'Reinstall complete', [
      'Your first reinstall is complete. Your Bytes, programs and upgrades are gone. Your Firmware is kept and is already making things faster.',
      'This is how it is meant to work.',
    ]),
  ach('reinstall_5', 'prestige', 'Format and Repeat', 'Reinstall 5 times.', { reinstalls: 5 },
    DOT, 'you did it again', [
      'The fan went quiet again this morning, then loud again. That used to worry me. Now I put the kettle on when it stops.',
      "Five times, Support says. That's five cups of tea you owe me.",
    ]),
  ach('reinstall_10', 'prestige', 'Install Wizard', 'Reinstall 10 times.', { reinstalls: 10 },
    SUP, 'Setup, tenth visit', [
      'Ten reinstalls. Setup has you on file now and skips the introductions.',
      'You still have to accept the license agreement. Legal will not move on that.',
    ]),
  ach('reinstall_50', 'prestige', 'Boot Loop Legend', 'Reinstall 50 times.', { reinstalls: 50 },
    PIP, 'Fifty fresh starts', [
      "Fifty reinstalls. The setup team named a progress bar after you. It's the fastest one we have.",
      "It's also shaped like a breadstick. That part was me.",
    ]),
  ach('firmware_10', 'prestige', 'Firm Handshake', 'Earn 10 Firmware in one OS version.', { firmwareTotal: 10 },
    SUP, 'Firmware report', [
      'You have earned 10 Firmware in this OS version. Your programs now run a little faster, permanently.',
      'They asked us to pass on a firm handshake. Programs do not have hands, so this email will have to do.',
    ]),
  ach('firmware_100', 'prestige', 'Hard Wired', 'Earn 100 Firmware in one OS version.', { firmwareTotal: 100 },
    GUS, 'Firmware chatter', [
      '100 Firmware. Your machine updates itself faster than I can read the logs.',
      'I used to read every line. Now I read the first one and nod. Gus.',
    ]),
  ach('firmware_1000', 'prestige', 'Flash Flood', 'Earn 1,000 Firmware in one OS version.', { firmwareTotal: 1000 },
    PIP, 'That is a lot of Firmware', [
      '1,000 Firmware in one OS version. The update servers ran out of the little blue progress squares and had to borrow some from the printer team.',
      'We sent the printer team truffles to say sorry.',
    ]),
  ach('os_baklava', 'prestige', 'Layers of Baklava', 'Upgrade ByteTime OS to Baklava.', { osVersion: 1 },
    PIP, 'Welcome to Baklava', [
      "Hi, Pip here, from the ByteTime OS team. I name the versions. Baklava is version B. I picked it because the code is all thin layers, and I'd rather not say what holds them together.",
      "Apricot was A, so you can see where this is going. I've got the next few picked already.",
    ]),
  ach('os_churro', 'prestige', 'Churros All Around', 'Upgrade ByteTime OS to Churro.', { osVersion: 2 },
    DOT, 'what is a churro?', [
      'Support wrote to the street to say your computer runs something called Churro now. I had to look it up.',
      "It's a stick of fried dough rolled in sugar, so I made a batch. Your fan sounds happier, if that's possible.",
    ]),
  ach('os_dango', 'prestige', 'Three on a Stick', 'Upgrade ByteTime OS to Dango.', { osVersion: 3 },
    PIP, 'Dango is here', [
      'Version D. Dango are sweet rice dumplings, three to a stick. Our build team is three people who queue at the snack machine in a row, so the name picked itself.',
      "Your programs should feel bouncier. I can't back that up with a number.",
    ]),
  ach('os_fudge', 'prestige', 'Fudge the Numbers', 'Upgrade ByteTime OS to Fudge.', { osVersion: 4 },
    REX, 'Fudge? already?', [
      "You're on Fudge already? Me too. Nearly. Mine's downloading. Nine percent.",
      'Eight percent. Is it supposed to go backwards?',
    ]),
  ach('os_gelato', 'prestige', 'Brain Freeze', 'Upgrade ByteTime OS to Gelato.', { osVersion: 5 },
    PIP, 'Gelato, served cold', [
      "Version G, Gelato. It doesn't run any cooler than Fudge. It only feels like it does, and I'll take that.",
      'I upgraded my test machine twice in one afternoon and got a brain freeze both times. Take it slower than I did.',
    ]),
  ach('os_halva', 'prestige', 'Apology Accepted', 'Upgrade ByteTime OS to Halva.', { osVersion: 6 },
    GUS, 'Halva traffic', [
      "You're on Halva. Version H. Pip from the OS team sent me a box of the stuff to apologize for your traffic.",
      'I ate it at the router desk. Apology accepted. Gus.',
    ]),
  ach('os_icedbun', 'prestige', 'Bun Voyage', 'Upgrade ByteTime OS to Iced Bun.', { osVersion: 7 },
    DOT, 'iced bun!', [
      'Iced Bun! At last, a version I can bake without looking anything up. I made a tray and left half on your step.',
      "Biscuit sat on the tray while it was warm. She only got two. I'm keeping those two.",
    ]),
  ach('os_jalebi', 'prestige', 'Jalebi Spiral', 'Upgrade ByteTime OS to Jalebi.', { osVersion: 8 },
    PIP, 'About the Jalebi spinner', [
      'Version J, Jalebi. Orange spirals soaked in syrup. I redrew the loading spinner to look like one, and Legal said it was distracting.',
      "So the spinner's plain again. The orange one is still on my machine.",
    ]),
  ach('os_kulfi', 'prestige', 'Cool as Kulfi', 'Upgrade ByteTime OS to Kulfi.', { osVersion: 9 },
    PIP, 'Kulfi, and a small problem', [
      "Version K, Kulfi. Frozen, creamy, on a stick, and the best version we've shipped.",
      'One problem. Nobody has named L. Lemon Bar has two votes. Going home has four.',
    ]),
  ach('challenge_1', 'prestige', 'House Rules', 'Finish a challenge install.', { challengesDone: 1 },
    PIP, 'You did it the hard way', [
      'The OS Team bet you would give up on that challenge. I did not take the bet.',
      'The bonus is yours until the next OS Upgrade. Then the rules reset and so does the bet.',
    ]),
  ach('challenge_4', 'prestige', 'By the Book', 'Finish 4 challenge installs.', { challengesDone: 4 },
    PIP, 'Four for four', [
      'Four challenge installs. The office now calls you the rulebook.',
      'Nobody here has finished Offline Control without peeking at the Control Center. We checked.',
    ]),

  // ------------------------------------------------------------ Apps
  ach('junk_50', 'apps', 'Taking Out the Trash', 'Delete 50 junk files in the Recycle Bin.', { junkDeleted: 50 },
    SUP, 'Recycle Bin report', [
      'You have permanently deleted 50 junk files. They included several copies of old homework and a file named readme_dont.txt.',
      'Nobody had read it.',
    ]),
  ach('defrag_10', 'apps', 'Block Party', 'Run Defrag 10 times.', { defragRuns: 10 },
    SUP, 'Defrag summary', [
      'You have run Defrag 10 times. Your files are now stored in neat rows.',
      'A tidy drive is a fast drive. Your desk is outside our remit.',
    ]),
  ach('defrag_100', 'apps', 'Defrag Devotee', 'Run Defrag 100 times.', { defragRuns: 100 },
    GUS, 'Defrag noise', [
      '100 Defrag runs. Each one puts a chirp on the line. Like crickets, but in time.',
      "I don't mind it. Keep that to yourself. Gus.",
    ]),
  ach('bestdefrag_30', 'apps', 'Tidy Sectors', 'Fix 30 blocks in a single Defrag run.', { bestDefrag: 30 },
    SUP, 'Defrag result: 30 blocks', [
      'You fixed 30 blocks in a single Defrag run. That is a good score.',
      'The more blocks you fix in one run, the bigger the boost.',
    ]),
  ach('bestdefrag_50', 'apps', 'Speedy Sweeper', 'Fix 50 blocks in a single Defrag run.', { bestDefrag: 50 },
    DOT, 'so fast', [
      'Twenty seconds of very fast clicking, then a happy little beep. Support says that was 50 blocks in one go.',
      'I tried Defrag on mine and fixed six. Biscuit got one by walking across the mouse.',
    ]),
  ach('play_1h', 'apps', 'Just One More Byte', 'Play for 1 hour.', { playTime: HOUR },
    DOT, 'an hour already?', [
      "Your fan's been going a full hour. I timed it with the egg timer, and then I made eggs, since it was out.",
      'Have a glass of water. And stand up for a minute.',
    ]),
  ach('play_10h', 'apps', 'Screen Tan', 'Play for 10 hours.', { playTime: 10 * HOUR },
    SUP, 'Ten hours of use', [
      'You have used ByteTime OS for ten hours. A faint blue glow on the face is common at this stage. Our designers call it a screen tan.',
      'It washes off, mostly.',
    ]),
  ach('play_100h', 'apps', 'Part of the Furniture', 'Play for 100 hours.', { playTime: 100 * HOUR },
    REX, '100 hours, huh', [
      "Dot says you've put in a hundred hours. I'm on a hundred and one. Roughly. I don't count.",
      "Ninety-eight. Don't tell Dot.",
    ]),
  ach('mail_40', 'apps', 'Inbox Explorer', 'Read 40 emails.', { mailRead: 40 },
    SUP, 'Thank you for reading', [
      'You have read 40 emails. Most users delete ours unopened.',
      'To mark the occasion we have sent you one more. We apologize for the extra email.',
    ]),
  ach('ach_20', 'apps', 'Gold Star Sticker', 'Unlock 20 other achievements.', { achievements: 20 },
    SUP, 'Twenty achievements', [
      'You have unlocked 20 achievements.',
      'There is no extra prize for reaching 20. We have put a gold star sticker on your file. It is a real sticker.',
    ]),
  ach('ach_40', 'apps', 'Trophy Shelf', 'Unlock 40 other achievements.', { achievements: 40 },
    DOT, 'you have so many trophies', [
      'Support keeps telling the street about your achievements. Forty now! You need a shelf for them.',
      "I've got a spare. Biscuit's on it at the moment, but she can be moved.",
    ]),
  // ------------------------------------------------------------ Packet Sorter
  ach('sorter_first', 'apps', 'Mail Room', 'Play a round of Packet Sorter.', { sorterRuns: 1 },
    GUS, 'Re: Mail room', [
      'Saw you sorting packets by hand. Red, green, blue.',
      "That's how we did it before the scripts. Gus.",
    ]),
  ach('sorter_best_20', 'apps', 'Quick Hands', 'Score 20 points in one Packet Sorter round.', { bestSorter: 20 },
    DOT, 'you sort fast', [
      'Quick little beeps through the wall, one after another. Afterwards Biscuit tried sorting her toys.',
      'She put them all in the red bin.',
    ]),
  ach('sorter_best_40', 'apps', 'Sorting Machine', 'Score 40 points in one Packet Sorter round.', { bestSorter: 40 },
    REX, 'I sort faster', [
      "Forty points? I got forty-one. Different day. You wouldn't have seen it.",
    ]),
  // ------------------------------------------------------------ random events
  ach('events_packet_1', 'apps', 'Special Delivery', 'Catch your first Lucky Packet.', { packets: 1 },
    DOT, 'a shiny thing flew past', [
      'Something small and glowing drifted past your window just now. Biscuit chased it the length of the wall.',
      "I think you got to it first. She's sulking.",
    ]),
  ach('events_packet_25', 'apps', 'Packet Collector', 'Catch 25 Lucky Packets.', { packets: 25 },
    GUS, 'Re: Stray packets', [
      "Lucky Packets aren't supposed to leave the network. Yours keep turning up on your desktop.",
      "I've stopped looking into it. Keep catching them. Gus.",
    ]),
  ach('biscuit_10', 'apps', 'Cat Person', 'Pet Biscuit 10 times.', { biscuitPets: 10 },
    DOT, 'Biscuit has a new favorite', [
      'Biscuit skipped her dinner yesterday and sat by your window instead.',
      'I am not jealous. I have bought her a new cushion, which she has ignored. Dot.',
    ]),
  ach('daily_7', 'apps', 'Fully Patched', 'Install 7 daily updates.', { dailyDone: 7 },
    PIP, 'Seven updates', [
      'You have installed seven daily updates. That makes you our most patched user.',
      'The mosaic was my idea. The color of the last piece was not. Pip.',
    ]),
  ach('events_popup_1', 'apps', 'I Clicked the Ad', 'Claim a prize from a pop-up offer.', { popups: 1 },
    PIP, 'about those pop-ups', [
      'Yes, the pop-ups are ours. I know how they look. The prizes are real.',
      "Don't tell the office I wrote the RAM one.",
    ]),
  // ------------------------------------------------------------ Secret
  ach('secret_rename', 'secret', 'Hello, My Name Is', 'Change your user name in Settings.', { event: 'rename' },
    SUP, 'Name change received', [
      'Your user name has been changed. We have updated our records, your mailbox and the name tag on your file.',
      'Further changes may require a longer name tag.',
    ], true),
  ach('secret_fullbin', 'secret', 'Full House Cleaning', 'Empty the Recycle Bin while it holds 6 files.', { event: 'fullBin' },
    SUP, 'Recycle Bin emptied at capacity', [
      'You waited until the Recycle Bin held all 6 files, then emptied it in one go.',
      'Our office dishwasher is run on the same principle.',
    ], true),
  ach('secret_nightowl', 'secret', 'Midnight Snacker', 'Play between midnight and 4 AM.', { event: 'nightOwl' },
    DOT, 'why are you awake', [
      'Why is your fan going at this hour? And why am I up to hear it? Go to bed.',
      "I'm going too. After this toast.",
    ], true),
  ach('secret_speedreinstall', 'secret', 'Microwave Install', 'Reinstall less than 15 minutes into an install.', { event: 'speedReinstall' },
    GUS, 'That was fast', [
      'You reinstalled less than fifteen minutes after the last one. The graph went up, down and up so fast it looked like a sneeze.',
      'Bless you. Gus.',
    ], true),
  ach('secret_noclick', 'secret', 'Look, No Hands', 'Reinstall without clicking the Process button once in that install.', { event: 'noClickInstall' },
    SUP, 'Mouse check', [
      'You completed an install without pressing the Process button once. We ran a check to confirm your mouse was plugged in.',
      'It was. The programs did all of it.',
    ], true),
  ach('secret_shutdown', 'secret', 'Lights Out', 'Use Shut Down.', { event: 'shutdown' },
    DOT, 'welcome back', [
      "Your fan stopped for a while and the whole street went quiet. I could hear my fridge. I didn't like it.",
      "Glad you're back. Biscuit sat by the wall the whole time.",
    ], true),
  ach('secret_readallmail', 'secret', 'Inbox Zero', 'Read every email while you have at least 20.', { event: 'readAllMail' },
    SUP, 'No unread mail', [
      'Every email in your inbox is marked as read. We have not seen this before.',
      'A printout now hangs in our lobby, next to the snack machine.',
    ], true),
  ach('secret_clicklogo', 'secret', 'Poke the Logo', 'Click the ByteTime logo on the boot screen.', { event: 'clickLogo' },
    PIP, 'You clicked my logo', [
      'You clicked the logo on the boot screen. I drew that late one night with a bag of candy and no brief.',
      'Clicking it does nothing, apart from this email. Hi.',
    ], true),
  ach('secret_zerobytes', 'secret', 'Flat Broke', 'Spend down to less than 1 byte with a purchase.', { event: 'zeroBytes' },
    REX, 'spent it all, huh', [
      'Heard you spent your last byte. Nothing left. Rookie move.',
      "I did it twice last week. Don't tell Dot.",
    ], true),
];
