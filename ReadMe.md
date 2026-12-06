# Omnidirectional Virtual Visual Acuity (OVVA): 
### A User-centric Visual Clarity Metric for Virtual Reality Head-mounted Displays and Environments
IEEE VR 2024 (TVCG journal track) paper
### [Paper](https://ieeexplore.ieee.org/document/10458404) | [Youtube Video](https://www.youtube.com/watch?v=nSSgNcdocbo) | [B站视频](https://www.bilibili.com/video/BV1xi421d7rt/)

**Try OVVA in your browser** · [https://chaosikaros.github.io/OVVA/webxr/](https://chaosikaros.github.io/OVVA/webxr/)

### [Introduction of Visual Clarity in VR](https://chaosikaros.github.io/blog/OVVA_Video_EN/) | [VR视觉清晰度的介绍](https://chaosikaros.github.io/blog/OVVA_Video_CN/)

## Overview

<img src="./attachments/ReadMe/media/video.gif" style="width:80%; height:auto;">
<p float="left">
  <img src="./attachments/ReadMe/media/image3.png" width="45%" />
  <img src="./attachments/ReadMe/media/image1.png" width="50%" /> 
</p>


Users' perceived image quality of virtual reality head-mounted displays (VR HMDs) is determined by multiple factors, including the HMD's structure, optical system, display and render resolution, and users' visual acuity (VA). Existing metrics such as pixels per degree (PPD) have limitations that prevent accurate comparison of different VR HMDs. One of the main limitations is that not all VR HMD manufacturers released the official PPD or details of their HMDs' optical systems. Without these details, developers and users cannot know the precise PPD or calculate it for a given HMD. The other issue is that the visual clarity varies with the VR environment. 

Our work has identified a gap in having a feasible metric that can measure the visual clarity of VR HMDs. To address this gap, we present an end-to-end and user-centric visual clarity metric, omnidirectional virtual visual acuity (OVVA), for VR HMDs. OVVA extends the physical visual acuity chart into a virtual format to measure the virtual visual acuity of an HMD's central focal area and its degradation in its noncentral area. OVVA provides a new perspective to measure visual clarity and can serve as an intuitive and accurate reference for VR applications sensitive to visual accuracy. Our results show that OVVA is a simple yet effective metric for comparing VR HMDs and environments.

## Key Features
<img src="./attachments/ReadMe/media/image10.JPG" style="width:100%; height:auto;">
<img src="./attachments/ReadMe/media/image2.png" style="width:80%; height:auto;">

## WebXR browser edition

Open [https://chaosikaros.github.io/OVVA/webxr/](https://chaosikaros.github.io/OVVA/webxr/) on a headset, computer or phone to try the two-stage OVVA test. Instructions are available in English and Chinese.

> **Render resolution limit.** Even at the 500% setting, WebXR’s maximum per-eye render resolution may be lower than in the native Unity PC version on the same headset. The browser or XR runtime can cap the requested scale. When comparing results, use the actual per-eye pixel dimensions shown on the result card.

| Open it on | What you can do |
| --- | --- |
| A WebXR headset browser or a PC with an active VR headset | Select **Enter VR** to measure central acuity and peripheral clarity. Set the viewing eye and request a render scale from 10% to 500%. The report shows the measured per-eye rendering resolution. |
| A desktop browser with WebGL and a mouse or trackpad | Select **Start desktop simulation** for a stereo Quest 3 preview. Use Space to continue, the arrow keys to answer and Backspace to repeat or finish. |
| A touch-only phone without immersive VR, or a browser where XR access is blocked or WebGL is unavailable | Use **2D practice** with on-screen buttons. You can also explore the paper figures or open the recorded example. |

The report includes the Unity-style result card, an optional explanation, a peripheral heatmap and accuracy curves. The central-acuity boxplot overlays eligible headset results from your history on the Study 3 distributions. The overall rank pools all 360 paper sessions and eligible local headset runs across models, resolutions and viewing eyes. Desktop simulations and 2D practice have no rank.

Completed tests stay in **History** in the browser where you took them. Select individual tests or **Select all**, then export a ZIP with one result card per test, a summary CSV, a trial CSV and a restorable JSON backup. You can also download either CSV or the JSON separately. To move results to another device, import the JSON there. **Delete selected** asks for confirmation before permanently removing the selected tests from this browser. Clearing site data can also remove them. No personal scores are uploaded.

- [Watch a complete simulated session](./webxr/examples/recorded-demo/walkthrough.mp4) or [see its result card](./webxr/examples/recorded-demo/result-card.png).
- For a local preview with Node.js 22 or newer, run `npm --prefix webxr start` from the repository root and open [localhost](http://127.0.0.1:4173/).
- See the [browser guide](./webxr/README.md) for headset controls, trusted HTTPS on a LAN, and [GitHub Pages setup](./webxr/README.md#deploy-to-github-pages).

## Unity installation and setup

The sample project is built using Unity 2021.3.17f1.
You can open the sample project directly or import the Unity package.

### Dependencies: 
- OpenXR Plugin
- TextMeshPro

### Steps:
1. Install the above Unity package dependencies.
2. Import the Unity package of OVVA.

## Unity test procedure

1. Adjust your HMD to the most comfortable position that allow you to see letter clearly.
2. The recognition task generates all 8 E letters on a ring first. You can start it by click on the Confirm button. When the test starts, all E letters will disappear and show up one by one randomly. Please indicate the orientation of the current E letter using directional buttons. In the first stage for CVVA measurement, be careful and do not make mistake, it is sensitive to mistakes.
3. In the second stage for CVVA degradation measurement, the test can be end if any letters on the ring fall outside your field of vision. The ring should display 8 letters in total.
4. Upon completion, you will receive an image for the interpretation of CVVA and its degradation. You can also find this image and raw OVVA data recording in “OVVA\OVVA\_Data\OVVADataset”.

<img src="./attachments/ReadMe/media/image3.png" style="width:70%; height:auto;">

## Getting Started

The example scenes are located in the Examples folder. It is recommended to build them and run instead of running in the Unity editor.

### OBSI

Scene: OBSI VR.unity

We introduce optotype-based standard images (OBSI) to reveal and highlight the key software factors that cause the non-uniform distribution of image quality in VR environments.

<img src="./attachments/ReadMe/media/image4.png" style="width:50%; height:auto;">

![Image11](./attachments/ReadMe/media/image11.png)

![Image5](./attachments/ReadMe/media/image5.png)

### OVVA Test with Keyboard  (available demo: "OVVA.Windows.exe.zip" in release page)

Scene: OVVA VR.unity

This is a remake version of OVVA test used in experiment. It contains tips UI with buttons for in-app instruction.
```
Attention: This is a VR application based on OpenXR, it should be run as a PC VR application.
```
Input: 
- Directional buttons = Arrow keys
- Confirm button = Space

Settings:
- Eye: Select the eye condition for the OVVA test (e.g., 'Both' condition means no eye is blocked, 'L' means the right eye's view will be obscured by a black texture)
- Stage2 Repetition: Adjust the number of repetitions for stage 2. A higher repetition number can help generate a more accurate heatmap.

### OVVA Analysis Example

Scene: OVVA Analysis.unity

This scene is an example of batch processing for multiple raw OVVA data recordings.

![Image6](./attachments/ReadMe/media/image6.png)

<p float="left">
  <img src="./attachments/ReadMe/media/image7.png" width="33%" />
  <img src="./attachments/ReadMe/media/image9.png" width="35%" /> 
  <img src="./attachments/ReadMe/media/image8.png" width="30%" />
</p>

### Optotypes Comparison

Scene: Optotypes comparison.unity

This scene is used to compare different rendering methods in Unity editor. Set the resolution to 1920*1080, change the scale to observe pixel-level details.
The rotation angle of the optotypes can be changed in runtime by modifying the "rotation angle" on the inspector of "OptotypesComparison".

### Known issues

1. In the first stage for CVVA measurement, if users clicked on wrong directional button for letter with recognizable orientation, they need to restart the task. The radial distance of the ring's center is adjusted using the bisection method in this stage. This is an approximation method used to find the roots of an equation by repeatedly dividing the interval. Correct answers increase the radial distance, while incorrect ones decrease it. Therefore, the first stage requires a 100% recognition rate to ensure the correct bisection method steps.

## Future Work

1. Improve the in-app instruction.
2. Boost performance of OBSI generator and OVVA heatmap generator.
3. Develop an online database for collection of public OVVA data.
4. Create a VR HMD name database for the filing system of OVVA database.
5. Change the recording file format from CSV to JSON.
6. Improve the OVVA test procedure by involving Bayesian methods to increase the level of fault tolerance.
7. Add input device support of VR controller by Unity's XR Interaction Toolkit (XRI).

## Contributions

We welcome community contributions to this repository.

## Citations
```bibtex
@ARTICLE{10458404,
  author={Wang, Jialin and Shi, Rongkai and Li, Xiaodong and Wei, Yushi and Liang, Hai-Ning},
  journal={IEEE Transactions on Visualization and Computer Graphics}, 
  title={Omnidirectional Virtual Visual Acuity: A User-Centric Visual Clarity Metric for Virtual Reality Head-Mounted Displays and Environments}, 
  year={2024},
  volume={30},
  number={5},
  pages={2033-2043},
  keywords={Visualization;Measurement;Resists;Rendering (computer graphics);Optical imaging;Image resolution;Optical sensors;Virtual reality;Head-mounted displays;Measurements;Visual clarity;Passthrough;Render resolution;Frame rate},
  doi={10.1109/TVCG.2024.3372127}}
```

Link to [Paper](https://ieeexplore.ieee.org/document/10458404)

Contact: chaosikaros@outlook.com
