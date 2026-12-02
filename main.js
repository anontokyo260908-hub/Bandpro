/* Berlin Psycho Nurses — 交互脚本
 * 1. 导航：宽度放不下时收起为右侧列表图标
 * 2. Live：三个 B 站视频左右轮播，按钮切屏时同步标题 / 来源，并只保留当前 iframe
 * 3. Members：宽屏放得下全部卡片时静态横排，放不下时切成主卡居中的自动轮播
 * 4. Discography：滚轮驱动专辑滚动（宽屏横向 / 窄屏纵向），滚到最后一张才放行到下一板块
 * 5. 黑胶播放器：打开 / 关闭 / 播放暂停（按钮 + 点唱片）/ 键盘
 * 6. 吸附：按内容实际高度决定是否启用 scroll-snap
 */
(function () {
  'use strict';

  var root = document.documentElement;

  /* ================= 导航自适应 ================= */

  var nav = document.getElementById('mainNav');
  var navMenu = document.getElementById('navMenu');
  var navToggle = nav ? nav.querySelector('.nav-toggle') : null;
  var navLinks = nav ? nav.querySelector('.nav-links') : null;

  if (nav && navMenu && navToggle && navLinks) {
    var MIN_GAP = 24;

    var measureNav = function () {
      nav.classList.remove('is-collapsed');

      var cs = getComputedStyle(nav);
      var padding = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      var logo = nav.querySelector('.nav-logo');
      var logoW = logo ? logo.getBoundingClientRect().width : 0;

      var need = navLinks.scrollWidth;
      var avail = nav.clientWidth - padding - logoW - MIN_GAP;

      if (need > avail) {
        nav.classList.add('is-collapsed');
      }
    };

    navToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = navMenu.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('click', function (e) {
      if (!navMenu.contains(e.target)) {
        navMenu.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });

    Array.prototype.forEach.call(navLinks.querySelectorAll('a'), function (a) {
      a.addEventListener('click', function () {
        navMenu.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });

    var navRaf = null;
    var scheduleNav = function () {
      if (navRaf !== null) return;
      navRaf = requestAnimationFrame(function () {
        navRaf = null;
        measureNav();
      });
    };

    measureNav();
    window.addEventListener('resize', scheduleNav);
    window.addEventListener('orientationchange', scheduleNav);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureNav);
    }
  }

  /* ================= Live 视频轮播 ================= */

  var liveSection = document.getElementById('live');

  if (liveSection) {
    var liveTrack = document.getElementById('liveTrack');
    var liveSlides = liveTrack
      ? Array.prototype.slice.call(liveTrack.querySelectorAll('.live-slide'))
      : [];
    var livePrev = document.getElementById('livePrev');
    var liveNext = document.getElementById('liveNext');
    var liveTitle = document.getElementById('liveTitle');
    var liveSub = document.getElementById('liveSub');
    var liveCount = document.getElementById('liveCount');
    var liveLink = document.getElementById('liveLink');

    if (liveTrack && liveSlides.length) {
      var liveIndex = 0;

      var pad2 = function (n) {
        return (n < 10 ? '0' : '') + n;
      };

      // 只让当前这一屏持有 src：切走的 iframe 清空 src。
      // 因为跨域的 B 站播放器没法从外部暂停，清掉 src 才能既省流量、
      // 又保证切走之后旧视频不会在后台继续出声。
      // 注意：清空要等滑出动画结束，否则切屏中途画面会先变成封面图。
      var mountFrame = function (slide) {
        var frame = slide.querySelector('iframe');
        if (!frame) return;
        var src = frame.getAttribute('data-src');
        if (src && !frame.getAttribute('src')) frame.setAttribute('src', src);
      };

      var clearFrame = function (slide) {
        var frame = slide.querySelector('iframe');
        if (!frame) return;
        var src = frame.getAttribute('src');
        if (!src) return;
        // 第一屏的地址写在 src 里，清空前先记到 data-src，之后才能重新挂载
        if (!frame.getAttribute('data-src')) frame.setAttribute('data-src', src);
        frame.removeAttribute('src');
      };

      var clearTimer = null;

      var showSlide = function (index) {
        var prevIndex = liveIndex;
        liveIndex = ((index % liveSlides.length) + liveSlides.length) % liveSlides.length;

        // 轨道宽度 = 视口宽度，所以每一屏正好是 100%
        liveTrack.style.transform = 'translateX(-' + (liveIndex * 100) + '%)';

        if (clearTimer !== null) {
          clearTimeout(clearTimer);
          clearTimer = null;
        }

        liveSlides.forEach(function (slide, i) {
          var active = i === liveIndex;
          // 刚滑出去的那一屏先留着画面，等动画播完再清
          var outgoing = i === prevIndex && prevIndex !== liveIndex;

          slide.classList.toggle('is-active', active);

          if (active) {
            slide.removeAttribute('aria-hidden');
            slide.removeAttribute('inert');
            mountFrame(slide);
          } else {
            slide.setAttribute('aria-hidden', 'true');
            slide.setAttribute('inert', '');
            if (!outgoing) clearFrame(slide);
          }
        });

        clearTimer = setTimeout(function () {
          clearTimer = null;
          liveSlides.forEach(function (slide, i) {
            if (i !== liveIndex) clearFrame(slide);
          });
        }, 560);

        var slide = liveSlides[liveIndex];
        var title = slide.getAttribute('data-title') || '';
        var sub = slide.getAttribute('data-sub') || '';
        var href = slide.getAttribute('data-href') || '#live';
        var source = slide.getAttribute('data-source') || 'bilibili';

        if (liveTitle) liveTitle.textContent = title;
        if (liveSub) liveSub.textContent = sub;
        if (liveCount) liveCount.textContent = pad2(liveIndex + 1) + ' / ' + pad2(liveSlides.length);

        if (liveLink) {
          liveLink.setAttribute('href', href);
          liveLink.textContent = source;
        }
      };

      /* 手机/竖屏自适应：
         当「视频 + 标题」不足页面高度的 60% 时，左右轮播会显得很小，
         改成三个视频纵向排列、板块内部滚动（和专辑列表一样）；
         够大时保持左右轮播。 */
      var liveShouldStack = function () {
        var contentW = liveSection.clientWidth * 0.9; // 左右各 5% 版心边距
        var videoW = Math.min(1100, contentW, window.innerHeight);
        var videoH = videoW * 9 / 16;
        return (videoH + 90) < window.innerHeight * 0.6;
      };

      var mountAllFrames = function () {
        if (clearTimer !== null) {
          clearTimeout(clearTimer);
          clearTimer = null;
        }
        liveSlides.forEach(function (slide) {
          slide.removeAttribute('inert');
          slide.removeAttribute('aria-hidden');
          mountFrame(slide);
        });
      };

      var applyLiveMode = function () {
        var stack = liveSlides.length > 1 && liveShouldStack();
        liveSection.classList.toggle('is-stacked', stack);

        if (stack) {
          liveTrack.style.transform = 'none';
          mountAllFrames();
        } else {
          showSlide(liveIndex);
        }
      };

      if (livePrev) {
        livePrev.addEventListener('click', function () {
          showSlide(liveIndex - 1);
        });
      }

      if (liveNext) {
        liveNext.addEventListener('click', function () {
          showSlide(liveIndex + 1);
        });
      }

      // 纵向堆叠时，列表滚到尽头后继续滚，就翻到相邻板块。
      // 否则整页吸附会把页面又拉回 Live 顶部，看起来像「卡住出不去」。
      var liveViewport = liveSection.querySelector('.live-viewport');

      var flipLiveSection = function (dir) {
        var next = dir > 0
          ? liveSection.nextElementSibling
          : liveSection.previousElementSibling;
        if (!next || !next.classList.contains('snap-section')) return false;
        next.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      };

      if (liveViewport) {
        liveViewport.addEventListener('wheel', function (e) {
          if (!liveSection.classList.contains('is-stacked')) return;

          var max = liveViewport.scrollHeight - liveViewport.clientHeight;
          var atBottom = liveViewport.scrollTop >= max - 2;
          var atTop = liveViewport.scrollTop <= 2;

          if ((e.deltaY > 0 && atBottom) || (e.deltaY < 0 && atTop)) {
            if (flipLiveSection(e.deltaY > 0 ? 1 : -1)) e.preventDefault();
          }
        }, { passive: false });
      }

      var liveRaf = null;
      var scheduleLiveMode = function () {
        if (liveRaf !== null) return;
        liveRaf = requestAnimationFrame(function () {
          liveRaf = null;
          applyLiveMode();
        });
      };

      // 首屏已在 HTML 里写好 src，这里同步一次状态即可
      applyLiveMode();
      window.addEventListener('resize', scheduleLiveMode);
      window.addEventListener('orientationchange', scheduleLiveMode);
      window.addEventListener('load', scheduleLiveMode);
    }
  }

  /* ================= Members：放不下 5 张时切成轮播 ================= */
  /* 宽屏一排放得下全部卡片 → 保持原来的静态横排；
     放不下（手机、普通笔记本）→ 主唱居中，其余卡片退到后面、缩小变暗，
     每 6 秒自动换一张。鼠标移上去暂停，点两侧卡片可以直接切到那张。 */

  var membersSection = document.getElementById('members');
  var membersWrap = membersSection
    ? membersSection.querySelector('.members-wrap')
    : null;

  if (membersWrap) {
    var membersStage = membersSection.querySelector('.members-stage');
    var membersPrev = document.getElementById('membersPrev');
    var membersNext = document.getElementById('membersNext');
    var memberCards = Array.prototype.slice.call(
      membersWrap.querySelectorAll('.member-card')
    );
    var memberCount = memberCards.length;
    var memberIndex = memberCount > 2 ? 2 : 0; // 初始居中：主唱 Yifu
    var memberTimer = null;
    var memberInView = true;
    var memberReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var memberIsCarousel = function () {
      return membersWrap.classList.contains('is-carousel');
    };

    // 卡片尺寸自适应：
    // 先按可用宽度算出「刚好放下一排」需要的卡片高度，
    // 和偏好的最大高度取小；只要卡片宽度还不小于 MIN_CARD_W，就保持静态横排。
    // 缩到 MIN_CARD_W 以下才切成轮播。
    var MIN_CARD_W = 180; // 想更早切轮播就调大，想更晚切就调小

    var memberPlan = function () {
      var preferred = Math.max(340, Math.min(660, window.innerHeight * 0.6));

      if (!memberCount) return { carousel: false, height: preferred };

      var cs = getComputedStyle(membersWrap);
      var gap = parseFloat(cs.columnGap) || 0;
      var padL = parseFloat(cs.paddingLeft) || 0;
      var padR = parseFloat(cs.paddingRight) || 0;
      var avail = membersWrap.clientWidth - padL - padR - gap * (memberCount - 1);
      var cardW = avail / memberCount;

      if (!(cardW > 0)) return { carousel: true, height: preferred };

      // 图片比例 242:680，高度 = 宽度 / (242/680)
      var fitH = cardW * (680 / 242);
      var h = Math.min(fitH, preferred);

      if (cardW >= MIN_CARD_W) return { carousel: false, height: h };
      return { carousel: true, height: preferred };
    };

    var resetMemberStyles = function () {
      memberCards.forEach(function (card) {
        card.style.transform = '';
        card.style.opacity = '';
        card.style.filter = '';
        card.style.zIndex = '';
        card.classList.remove('is-center');
        card.removeAttribute('tabindex');
        card.removeAttribute('role');
        card.removeAttribute('aria-label');
      });
    };

    var layoutMembers = function () {
      if (!memberCount) return;

      var cardW = memberCards[0].offsetWidth || 1;
      var spacing = cardW * 0.85;
      var half = memberCount / 2;

      memberCards.forEach(function (card, i) {
        var d = i - memberIndex;
        // 取环形上最近的一侧，保证 5 张卡始终围绕中心排开
        if (d > half) d -= memberCount;
        if (d < -half) d += memberCount;

        var abs = Math.abs(d);
        var scale = abs === 0 ? 1 : Math.max(0.62, 1 - abs * 0.14);
        var x = d * spacing;
        var y = abs * cardW * 0.1;
        // 白底上不能用 opacity 压暗（会发白），用 brightness 才是「变暗」
        var brightness = abs === 0 ? 1 : (abs === 1 ? 0.62 : 0.46);

        card.style.transform =
          'translate(-50%, -50%) translate(' + x.toFixed(1) + 'px, ' +
          y.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
        card.style.filter = 'brightness(' + brightness + ')';
        card.style.zIndex = String(20 - abs);
        card.classList.toggle('is-center', abs === 0);

        var portrait = card.querySelector('.card-portrait');
        var label = portrait ? portrait.alt : '';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute(
          'aria-label',
          (abs === 0 ? '当前成员：' : '切换到：') + label
        );
      });
    };

    var stopMemberAuto = function () {
      if (memberTimer !== null) {
        clearInterval(memberTimer);
        memberTimer = null;
      }
    };

    var startMemberAuto = function () {
      stopMemberAuto();
      if (memberReduce || !memberIsCarousel() || !memberInView) return;
      memberTimer = setInterval(function () {
        memberIndex = (memberIndex + 1) % memberCount;
        layoutMembers();
      }, 6000);
    };

    var selectMember = function (i) {
      if (!memberIsCarousel()) return;
      memberIndex = ((i % memberCount) + memberCount) % memberCount;
      layoutMembers();
      startMemberAuto();
    };

    var applyMembersMode = function () {
      var plan = memberPlan();

      if (memberCount) {
        membersWrap.style.setProperty('--member-h', plan.height.toFixed(1) + 'px');
      }

      membersWrap.classList.toggle('is-carousel', plan.carousel);
      if (membersStage) {
        membersStage.classList.toggle('has-carousel', plan.carousel);

        // 左右按钮会压到卡片上时，改放到卡片下方
        var below = false;
        if (plan.carousel && membersPrev && memberCards.length) {
          var cardW = memberCards[0].offsetWidth || 0;
          var navW = membersPrev.offsetWidth || 44;
          // 最外侧那张卡的外沿 + 按钮半径 + 间距
          var outer = cardW * 2.06 + navW / 2 + 8;
          below = outer > membersStage.clientWidth / 2;
        }

        membersStage.classList.toggle('nav-below', below);

        if (below) {
          var gap =
            membersSection.getBoundingClientRect().bottom -
            membersStage.getBoundingClientRect().bottom;
          membersStage.style.setProperty(
            '--members-below-gap',
            Math.max(0, gap).toFixed(1) + 'px'
          );
        }
      }

      if (plan.carousel) {
        layoutMembers();
        startMemberAuto();
      } else {
        stopMemberAuto();
        resetMemberStyles();
      }
    };

    memberCards.forEach(function (card, i) {
      card.addEventListener('click', function () {
        selectMember(i);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          selectMember(i);
        }
      });
    });

    if (membersPrev) {
      membersPrev.addEventListener('click', function () {
        selectMember(memberIndex - 1);
      });
    }

    if (membersNext) {
      membersNext.addEventListener('click', function () {
        selectMember(memberIndex + 1);
      });
    }

    if (membersStage) {
      membersStage.addEventListener('mouseenter', stopMemberAuto);
      membersStage.addEventListener('mouseleave', startMemberAuto);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        memberInView = entries[0].isIntersecting;
        if (memberInView) startMemberAuto();
        else stopMemberAuto();
      }, { threshold: 0.35 }).observe(membersSection);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopMemberAuto();
      else startMemberAuto();
    });

    var memberRaf = null;
    var scheduleMembers = function () {
      if (memberRaf !== null) return;
      memberRaf = requestAnimationFrame(function () {
        memberRaf = null;
        applyMembersMode();
      });
    };

    applyMembersMode();
    window.addEventListener('resize', scheduleMembers);
    window.addEventListener('orientationchange', scheduleMembers);
    window.addEventListener('load', scheduleMembers);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(scheduleMembers);
    }
  }

  /* ================= 黑胶播放器 ================= */

  var player = document.getElementById('recordPlayer');

  if (player) {
    var contents = Array.prototype.slice.call(player.querySelectorAll('.album-content'));
    var triggers = Array.prototype.slice.call(document.querySelectorAll('.album-item button'));
    var discs = Array.prototype.slice.call(player.querySelectorAll('.record-disc'));
    var closeBtn = player.querySelector('.player-close');
    var playBtn = player.querySelector('.player-play');
    var audio = document.getElementById('albumAudio');

    var current = 0;
    var paused = false;

    var isOpen = function () {
      return player.classList.contains('is-open');
    };

    var loadAudio = function (el) {
      if (!audio) return;
      var src = el.getAttribute('data-audio') || '';
      audio.pause();
      if (!src) {
        audio.removeAttribute('src');
        return;
      }
      if (audio.getAttribute('src') !== src) {
        audio.setAttribute('src', src);
        audio.load();
      }
    };

    var tryPlay = function () {
      if (!audio || !audio.getAttribute('src')) return;
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    };

    var setPaused = function (next) {
      paused = next;
      player.classList.toggle('is-paused', paused);
      if (playBtn) {
        playBtn.classList.toggle('is-playing', !paused);
        playBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause');
        playBtn.setAttribute('aria-pressed', String(!paused));
      }
      if (paused && audio) audio.pause();
    };

    var togglePause = function () {
      setPaused(!paused);
      if (!paused) tryPlay();
    };

    var show = function (index) {
      if (!contents.length) return;
      current = ((index % contents.length) + contents.length) % contents.length;
      contents.forEach(function (el, i) {
        el.classList.toggle('is-active', i === current);
      });
      player.classList.add('is-open');
      player.setAttribute('aria-hidden', 'false');
      setPaused(false);
      loadAudio(contents[current]);
      tryPlay();
    };

    var close = function () {
      player.classList.remove('is-open');
      player.setAttribute('aria-hidden', 'true');
      contents.forEach(function (el) {
        el.classList.remove('is-active');
      });
      if (audio) audio.pause();
      setPaused(false);
    };

    triggers.forEach(function (btn) {
      btn.addEventListener('click', function () {
        show(parseInt(btn.dataset.index, 10) || 0);
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', close);
    if (playBtn) playBtn.addEventListener('click', togglePause);

    discs.forEach(function (disc) {
      disc.addEventListener('click', function (e) {
        e.stopPropagation();
        togglePause();
      });
      disc.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          togglePause();
        }
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('.nav-links a'), function (a) {
      a.addEventListener('click', close);
    });

    document.addEventListener('keydown', function (e) {
      if (isOpen()) {
        if (e.key === 'Escape') {
          close();
          return;
        }
        if (e.key === 'ArrowLeft') {
          show(current - 1);
          return;
        }
        if (e.key === 'ArrowRight') {
          show(current + 1);
          return;
        }
        if (e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          togglePause();
          return;
        }
      }

      if (e.key === 'Escape' && location.hash === '#showModal') {
        location.hash = '#shows';
      }
    });

    player.setAttribute('aria-hidden', 'true');

    /* ================= Discography：滚轮驱动专辑滚动 ================= */

    var discography = document.getElementById('discography');
    var carousel = discography ? discography.querySelector('.album-carousel') : null;

    if (discography && carousel) {
      var target = 0;
      var pos = 0;
      var rafId = null;
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      var isVertical = function () {
        return getComputedStyle(carousel).flexDirection === 'column';
      };

      var maxScroll = function () {
        return isVertical()
          ? Math.max(0, carousel.scrollHeight - carousel.clientHeight)
          : Math.max(0, carousel.scrollWidth - carousel.clientWidth);
      };

      var readScroll = function () {
        return isVertical() ? carousel.scrollTop : carousel.scrollLeft;
      };

      var writeScroll = function (v) {
        if (isVertical()) carousel.scrollTop = v;
        else carousel.scrollLeft = v;
      };

      var syncFromDom = function () {
        pos = readScroll();
        target = pos;
      };

      var tick = function () {
        var diff = target - pos;
        if (Math.abs(diff) < 0.5) {
          pos = target;
          writeScroll(pos);
          rafId = null;
          return;
        }
        pos += diff * (reduceMotion ? 1 : 0.18);
        writeScroll(pos);
        rafId = requestAnimationFrame(tick);
      };

      var start = function () {
        if (rafId === null) rafId = requestAnimationFrame(tick);
      };

      carousel.addEventListener('scroll', function () {
        if (rafId === null) syncFromDom();
      }, { passive: true });

      syncFromDom();

      // 滚到底再滚 → 主动翻到相邻板块。
      // 不依赖滚动链（之前加过 overscroll-behavior: contain，反而把翻页堵死了）
      var flipTo = function (dir) {
        var next = dir > 0 ? discography.nextElementSibling : discography.previousElementSibling;
        if (!next || !next.classList.contains('snap-section')) return false;
        next.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      };

      discography.addEventListener('wheel', function (e) {
        if (isOpen()) return;

        // 竖向列表（窄屏）交给浏览器原生滚动：自己接管滚轮再逐帧写 scrollTop，
        // 会和惯性滚动、吸附互相打架，表现就是一卡一卡
        if (isVertical()) return;

        if (Math.abs(discography.getBoundingClientRect().top) > 10) return;

        var max = maxScroll();
        if (max <= 0) return;

        var delta = e.deltaY;
        if (e.deltaMode === 1) delta *= 16;
        else if (e.deltaMode === 2) {
          delta *= isVertical() ? carousel.clientHeight : carousel.clientWidth;
        }

        if ((delta < 0 && target <= 0) || (delta > 0 && target >= max)) {
          if (flipTo(delta > 0 ? 1 : -1)) e.preventDefault();
          return;
        }

        e.preventDefault();
        target = Math.min(max, Math.max(0, target + delta));
        start();
      }, { passive: false });

      window.addEventListener('resize', function () {
        var max = maxScroll();
        target = Math.min(target, max);
        pos = Math.min(pos, max);
        syncFromDom();
      });
    }
  }

  /* ================= 标题衬线：进入板块时从边缘展开 ================= */

  var titleLines = Array.prototype.slice.call(document.querySelectorAll('.title-line'));

  if (titleLines.length) {
    if ('IntersectionObserver' in window) {
      var titleObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          entry.target.classList.toggle('is-inview', entry.isIntersecting);
        });
      }, { threshold: 0.55 });

      titleLines.forEach(function (el) {
        titleObserver.observe(el);
      });
    } else {
      titleLines.forEach(function (el) {
        el.classList.add('is-inview');
      });
    }
  }

  /* ================= 吸附：按内容实际高度决定 ================= */

  var sections = Array.prototype.slice.call(document.querySelectorAll('.snap-section'));

  var checkSnap = function () {
    if (!sections.length) return;

    root.classList.remove('no-snap');
    root.classList.add('is-measuring');
    void root.offsetHeight;

    var overflow = false;
    for (var i = 0; i < sections.length; i++) {
      var s = sections[i];
      var oy = getComputedStyle(s).overflowY;
      // 允许板块自己滚动（overflow-y: auto / scroll）时不算「放不下」，
      // 这样手机上仍然保留整页吸附
      var canScroll = oy === 'auto' || oy === 'scroll';
      if (!canScroll && s.scrollHeight > s.clientHeight + 2) {
        overflow = true;
        break;
      }
    }

    root.classList.remove('is-measuring');

    if (overflow) root.classList.add('no-snap');
  };

  var snapRaf = null;
  var scheduleSnap = function () {
    if (snapRaf !== null) return;
    snapRaf = requestAnimationFrame(function () {
      snapRaf = null;
      checkSnap();
    });
  };

  checkSnap();
  window.addEventListener('resize', scheduleSnap);
  window.addEventListener('orientationchange', scheduleSnap);
  window.addEventListener('load', function () {
    scheduleSnap();
    // 图片/字体晚到会改变板块高度，补测两次
    setTimeout(scheduleSnap, 800);
    setTimeout(scheduleSnap, 2200);
  });

  // 图片加载完成也会改变板块高度
  Array.prototype.forEach.call(document.images, function (img) {
    if (!img.complete) {
      img.addEventListener('load', scheduleSnap);
      img.addEventListener('error', scheduleSnap);
    }
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleSnap);
  }

  /* ================= 调试：控制台执行 snapDebug() ================= */

  window.snapDebug = function () {
    root.classList.add('is-measuring');
    void root.offsetHeight;

    var rows = sections.map(function (s) {
      return {
        id: s.id || s.className,
        scrollHeight: s.scrollHeight,
        clientHeight: s.clientHeight,
        overflow: s.scrollHeight - s.clientHeight
      };
    });

    root.classList.remove('is-measuring');

    console.table(rows);
    console.log('当前状态:', root.className || '(吸附开启)');
    return rows;
  };
})();
