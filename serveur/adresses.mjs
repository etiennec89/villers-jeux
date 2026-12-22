// Adresses de l'ordinateur utilisables depuis un téléphone, la plus probable d'abord.
// On écarte ce qu'un téléphone ne peut pas joindre : boucle locale, machines virtuelles (WSL, VMware, VirtualBox…), VPN.
import { networkInterfaces } from "node:os";
const VIRTUEL = /vEthernet|WSL|Hyper-?V|VMware|vmnet|VirtualBox|vbox|docker|podman|^br-|^veth|virbr|\bTAP\b|\bTUN\b|^utun|^tun|^tap|^ppp|VPN|Tailscale|ZeroTier|^zt|WireGuard|^wg\d|NordLynx|Hamachi|Radmin|Proton|Mullvad|WARP|Bluetooth|Loopback|Npcap/i;
const MAC_VIRTUELLE = /^(00:50:56|00:0c:29|00:05:69|00:1c:14|0a:00:27|08:00:27|00:15:5d|02:42)/i;
const PARTAGE_WINDOWS = "192.168.137."; // point d'accès mobile de Windows : s'il est allumé, c'est pour la soirée

export function trier(interfaces) {
  const bonnes = [];
  for (const [nom, liste] of Object.entries(interfaces)) for (const a of liste || []) {
    if ((a.family !== "IPv4" && a.family !== 4) || a.internal || VIRTUEL.test(nom) || MAC_VIRTUELLE.test(a.mac || "")) continue;
    if (/^(169\.254|127|0)\./.test(a.address) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(a.address) || a.netmask === "255.255.255.255") continue;
    const prive = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address);
    const rang = a.address.startsWith(PARTAGE_WINDOWS) ? 0 : !prive ? 4 : /wi-?fi|wlan|wlp|sans fil|^en0$/i.test(nom) ? 1 : /ethernet|^en|^eth/i.test(nom) ? 2 : 3;
    bonnes.push({ nom: a.address.startsWith(PARTAGE_WINDOWS) ? "Partage Wi-Fi de cet ordinateur" : nom, ip: a.address, rang });
  }
  return bonnes.sort((a, b) => a.rang - b.rang);
}
export const adressesReseau = () => trier(networkInterfaces());
