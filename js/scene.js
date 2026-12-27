// Affichage 3D avec Three.js. Le décor et la voiture sont provisoires.
class Scene {
  constructor(canvas) {
    this.rendu = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.rendu.setPixelRatio(Math.min(devicePixelRatio, REGLAGES.affichage.densiteMax));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xb9d3e0);
    this.scene.fog = new THREE.Fog(0xb9d3e0, 60, 190);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x54615a, 2.2));
    const soleil = new THREE.DirectionalLight(0xfff1d6, 2.2);
    soleil.position.set(30, 50, -20);
    this.scene.add(soleil);

    // Le sol suit la voiture case par case : il paraît infini.
    this.sol = new THREE.Group();
    const plan = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x5d6b68 }));
    plan.rotation.x = -Math.PI / 2;
    const grille = new THREE.GridHelper(400, 80, 0x92a39e, 0x92a39e);
    grille.position.y = 0.02;
    this.sol.add(plan, grille);
    this.scene.add(this.sol);

    this.creerVoiture();
    this.capCamera = 0;
    this.redimensionner();
    addEventListener("resize", () => this.redimensionner());
  }

  creerVoiture() {
    const bloc = (l, h, p, couleur, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), new THREE.MeshLambertMaterial({ color: couleur }));
      m.position.set(0, y, z);
      return m;
    };
    this.auto = new THREE.Group();
    this.auto.add(bloc(1.8, 0.55, 4.2, 0xd8432b, 0.62, 0), bloc(1.5, 0.5, 2, 0x1d2f3a, 1.12, -0.3), bloc(1.52, 0.08, 1.7, 0xd8432b, 1.4, -0.3));
    for (const x of [-0.6, 0.6]) {
      const phare = bloc(0.35, 0.16, 0.06, 0xfff6d0, 0.7, 2.1); phare.position.x = x;
      const feu = bloc(0.35, 0.16, 0.06, 0x6d0f0a, 0.7, -2.1); feu.position.x = x;
      this.auto.add(phare, feu);
    }

    const forme = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 20).rotateZ(Math.PI / 2);
    const jante = new THREE.BoxGeometry(0.3, 0.4, 0.09);
    this.roues = [];
    for (const z of [1.3, -1.3]) for (const x of [-0.88, 0.88]) {
      const pivot = new THREE.Group(); // tourne avec le volant
      const roue = new THREE.Mesh(forme, new THREE.MeshLambertMaterial({ color: 0x16191b })); // roule
      roue.add(new THREE.Mesh(jante, new THREE.MeshLambertMaterial({ color: 0xc9d0d3 })));
      pivot.add(roue);
      pivot.position.set(x, 0.36, z);
      this.auto.add(pivot);
      this.roues.push({ pivot, roue, avant: z > 0 });
    }
    this.scene.add(this.auto);
  }

  redimensionner() {
    this.rendu.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  recentrer(voiture) { this.capCamera = voiture.cap; }

  dessiner(voiture, dt) {
    this.auto.position.set(voiture.x, 0, voiture.z);
    this.auto.rotation.y = voiture.cap;
    for (const { pivot, roue, avant } of this.roues) {
      if (avant) pivot.rotation.y = voiture.braquage;
      roue.rotation.x += voiture.vitesse * dt / 0.36;
    }
    this.sol.position.set(Math.round(voiture.x / 5) * 5, 0, Math.round(voiture.z / 5) * 5);

    const c = REGLAGES.camera;
    this.capCamera += (voiture.cap - this.capCamera) * (1 - Math.exp(-c.souplesse * dt));
    this.camera.position.set(
      voiture.x - Math.sin(this.capCamera) * c.distance, c.hauteur,
      voiture.z - Math.cos(this.capCamera) * c.distance);
    this.camera.lookAt(voiture.x, 1.1, voiture.z);
    this.rendu.render(this.scene, this.camera);
  }
}
