import axios from 'axios';
import { Wallet } from 'ethers';
import fs from 'fs/promises';
import { appendFileSync, existsSync } from 'fs';
import chalk from 'chalk';
import CFonts from 'cfonts';
import readline from 'readline';
import HttpsProxyAgent from 'http-proxy-agent';
import SocksProxyAgent from 'socks-proxy-agent';

// --- KONFIGURASI ---
const API_BASE_URL = 'https://hub-playai.up.railway.app';
const HEADERS = {
    'accept': 'application/json, text/plain, */*',
    'accept-language': 'en-US,en;q=0.9',
    'content-type': 'application/json',
    'origin': 'https://app-playai.up.railway.app',
    'referer': 'https://app-playai.up.railway.app/',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
};

// --- FUNGSI BANTUAN ---
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const askQuestion = (query) => new Promise(resolve => rl.question(query, resolve));
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const log = {
    info: (msg) => console.log(chalk.blue(`[ℹ️] ${msg}`)),
    success: (msg) => console.log(chalk.green(`[✅] ${msg}`)),
    error: (msg) => console.log(chalk.red(`[❌] ${msg}`)),
    warn: (msg) => console.log(chalk.yellow(`[⚠️] ${msg}`)),
    task: (msg) => console.log(chalk.magenta(`\n✨ --- ${msg} --- ✨\n`)),
};

const createAxiosInstance = (proxy) => {
    if (!proxy) return axios.create({ baseURL: API_BASE_URL, headers: HEADERS });

    let agent;
    if (proxy.startsWith('http')) {
        agent = new HttpsProxyAgent(proxy);
    } else if (proxy.startsWith('socks')) {
        agent = new SocksProxyAgent(proxy);
    } else {
        log.error(`Format proxy tidak didukung: ${proxy}`);
        return axios.create({ baseURL: API_BASE_URL, headers: HEADERS });
    }
    
    return axios.create({
        baseURL: API_BASE_URL,
        headers: HEADERS,
        httpsAgent: agent,
        httpAgent: agent,
        timeout: 20000
    });
};

// --- LOGIKA UTAMA BOT ---
const registerAccount = async (wallet, referralCode, proxy) => {
    let client = createAxiosInstance(proxy);
    const address = wallet.address;
    log.info(`Mencoba mendaftar dengan wallet: ${chalk.cyan(address)}`);

    try {
        log.info('🔑 Langkah 1: Meminta Nonce dari Server...');
        const nonceResponse = await client.get('/auth/wallet');
        const { message, nonce } = nonceResponse.data;
        log.success(`Berhasil mendapatkan pesan tantangan.`);

        log.info('✍️  Langkah 2: Menandatangani Pesan...');
        const signature = await wallet.signMessage(message);
        log.success('Pesan berhasil ditandatangani!');
        
        log.info('🚀 Langkah 3: Otentikasi Wallet...');
        const loginResponse = await client.post('/auth/wallet', {
            nonce,
            signature,
            wallet: address
        });
        const jwtToken = loginResponse.data.jwt;
        appendFileSync('tokens.txt', `${address}:${jwtToken}\n`);
        log.success('Berhasil mendapatkan token JWT!');

        client.defaults.headers.common['Authorization'] = `Bearer ${jwtToken}`;
        await sleep(1500);
        
        log.info("📊 Langkah 4: Mengambil data pengguna...");
        const userResponse = await client.get('/user');
        log.success(`Berhasil mengambil data pengguna.`);
        console.log(chalk.gray(`   Wallets terdaftar: ${JSON.stringify(userResponse.data.wallets)}`));

        log.info('👤 Langkah 5: Membuat Username...');
        const randomUsername = `janda${Math.floor(Math.random() * 90000 + 10000)}`;
        await client.post('/user/username', { username: randomUsername });
        log.success(`Username berhasil dibuat: ${chalk.yellow(randomUsername)}`);

        if (referralCode) {
            log.info(`🔗 Langkah 6: Menggunakan kode referral: ${chalk.yellow(referralCode)}`);
            await sleep(1500);
            
            const validResponse = await client.get(`/user/referral-code/valid?code=${referralCode}`);
            if (validResponse.data.status === true) {
                log.success('   Status referral: Valid!');

                // --- PERUBAHAN DI SINI ---
                log.info('   Menunggu 2 detik untuk memastikan server siap...');
                await sleep(2000); // Menambahkan jeda 2 detik sesuai permintaan

                const addResponse = await client.post('/user/referral-code/add', { code: referralCode });
                
                // Menganggap selalu berhasil jika tidak ada error, sesuai pengamatan Anda
                log.success(`   Kode referral berhasil digunakan!`);
                console.log(chalk.gray(`   Detail Respons: ${JSON.stringify(addResponse.data)}`));
                // --- AKHIR DARI PERUBAHAN ---

            } else {
                log.error('   Status referral: Tidak valid!');
            }
        }
        return true;

    } catch (error) {
        if (error.response) {
            const errorMsg = error.response.data.message || error.response.data;
            log.error(`Error: ${error.response.status} - ${JSON.stringify(errorMsg)}`);
        } else if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
            log.error('Proxy Gagal: Koneksi timeout.');
        } else {
            log.error(`Terjadi kesalahan: ${error.message}`);
        }
        return false;
    }
};

// --- FUNGSI MAIN (Tidak ada perubahan) ---
const main = async () => {
    CFonts.say('Airdrop 888', { font: 'block', align: 'center', colors: ['cyan', 'yellow'], background: 'transparent', space: true });
    console.log(chalk.yellow.bold('Script coded by - @balveerxyz || Klok Autoref\n'));

    const walletChoice = await askQuestion(chalk.blue('Pilih mode pembuatan akun:\n1. Gunakan wallets.json\n2. Buat wallet baru\nPilihan Anda: '));
    let walletsInfo = [];

    if (walletChoice === '1') {
        if (!existsSync('wallets.json')) {
            log.error('File wallets.json tidak ditemukan!'); return;
        }
        const walletsData = await fs.readFile('wallets.json', 'utf-8');
        try {
            walletsInfo = JSON.parse(walletsData);
        } catch(e) {
            log.error('Format wallets.json tidak valid. Pastikan formatnya adalah JSON Array.'); return;
        }
        log.success(`Berhasil memuat ${walletsInfo.length} wallet dari wallets.json.`);
    } else if (walletChoice === '2') {
        const countStr = await askQuestion(chalk.blue('Mau buat berapa akun baru?: '));
        const count = parseInt(countStr, 10);
        if (isNaN(count) || count <= 0) {
            log.error('Jumlah tidak valid.'); return;
        }
        log.info(`Membuat ${count} wallet baru...`);
        let newWallets = [];
        for (let i = 0; i < count; i++) {
            const newWallet = Wallet.createRandom();
            const walletInfo = { address: newWallet.address, privateKey: newWallet.privateKey, mnemonic: newWallet.mnemonic.phrase };
            walletsInfo.push(walletInfo);
            newWallets.push(walletInfo);
        }
        await fs.writeFile('walletsnew.json', JSON.stringify(newWallets, null, 2));
        log.success(`${count} wallet baru berhasil dibuat dan disimpan di walletsnew.json.`);
    } else {
        log.error('Pilihan tidak valid.'); return;
    }

    const useProxy = await askQuestion(chalk.blue('Mau menggunakan proxy? (y/n): '));
    let proxies = [];
    if (useProxy.toLowerCase() === 'y') {
        if (!existsSync('proxy.txt')) {
            log.error('File proxy.txt tidak ditemukan! Bot akan berjalan tanpa proxy.');
        } else {
            const proxyData = await fs.readFile('proxy.txt', 'utf-8');
            proxies = proxyData.split(/\r?\n/).filter(p => p.trim() !== '');
            log.success(`Berhasil memuat ${proxies.length} proxy.`);
        }
    }
    
    const referralCode = await askQuestion(chalk.blue('Masukkan kode referral (opsional, tekan enter untuk melewati): '));

    log.task(`MEMULAI PROSES PENDAFTARAN UNTUK ${walletsInfo.length} AKUN`);

    let proxyIndex = 0;
    for (let i = 0; i < walletsInfo.length; i++) {
        const pk = walletsInfo[i].privateKey;
        if (!pk) {
            log.warn(`⚠️  Akun ke-${i + 1} dilewati karena tidak memiliki privateKey.`); continue;
        }
        let wallet;
        try {
            wallet = new Wallet(pk);
        } catch (e) {
            log.error(`Gagal memuat private key untuk akun ke-${i + 1}. Error: ${e.message}`); continue;
        }

        log.task(`Memproses Akun ${i + 1}/${walletsInfo.length}`);

        let success = false;
        let attempts = 0;
        const maxAttempts = proxies.length > 0 ? proxies.length : 1;

        while (!success && attempts < maxAttempts) {
            const currentProxy = proxies.length > 0 ? proxies[proxyIndex % proxies.length] : null;
            if (currentProxy) {
                log.info(`🔄 Menggunakan proxy: ${currentProxy} (Percobaan ${attempts + 1})`);
            }
            success = await registerAccount(wallet, referralCode.trim(), currentProxy);
            if (!success && proxies.length > 0) {
                log.warn('Proses gagal, mencoba dengan proxy berikutnya...');
                proxyIndex++; attempts++; await sleep(3000);
            } else { break; }
        }

        if (success) {
            log.success(`🎉 Akun ${i + 1} (${wallet.address}) berhasil didaftarkan!`);
        } else {
            log.error(`💀 Gagal mendaftarkan Akun ${i + 1} (${wallet.address}).`);
        }
        
        if (i < walletsInfo.length - 1) {
            const delay = 5;
            log.info(`Menunggu ${delay} detik sebelum memproses akun berikutnya...`);
            await sleep(delay * 1000);
        }
    }
    log.task('SEMUA PROSES SELESAI');
    rl.close();
};

main().catch(err => console.error(err));