#import <React/RCTViewManager.h>
#import <UIKit/UIKit.h>

#import "CountlySessionReplay.h"

#if TARGET_OS_IOS

// The views of SessionReplayMask and SessionReplayBlock. Each is marked when it is made, before it has content or is on
// the screen, and stays marked when React Native uses it again.

/// SessionReplayMask with the old architecture. With the new one it gives JavaScript the props of the component below.
@interface CountlySessionReplayMaskManager : RCTViewManager
@end

@implementation CountlySessionReplayMaskManager

RCT_EXPORT_MODULE(CountlySessionReplayMask)

- (UIView *)view {
    UIView *view = [super view];
    [CountlySessionReplay.sharedInstance maskView:view];
    return view;
}

@end

/// SessionReplayBlock with the old architecture. With the new one it gives JavaScript the props of the component below.
@interface CountlySessionReplayBlockManager : RCTViewManager
@end

@implementation CountlySessionReplayBlockManager

RCT_EXPORT_MODULE(CountlySessionReplayBlock)

- (UIView *)view {
    UIView *view = [super view];
    [CountlySessionReplay.sharedInstance blockView:view];
    return view;
}

@end

#ifdef RCT_NEW_ARCH_ENABLED

#import <React/RCTComponentViewFactory.h>
#import <React/RCTViewComponentView.h>
#import <react/renderer/components/view/ConcreteViewShadowNode.h>
#import <react/renderer/core/ConcreteComponentDescriptor.h>

using namespace facebook::react;

extern const char CountlySessionReplayMaskName[] = "CountlySessionReplayMask";
extern const char CountlySessionReplayBlockName[] = "CountlySessionReplayBlock";

using CountlySessionReplayMaskDescriptor = ConcreteComponentDescriptor<ConcreteViewShadowNode<CountlySessionReplayMaskName>>;
using CountlySessionReplayBlockDescriptor = ConcreteComponentDescriptor<ConcreteViewShadowNode<CountlySessionReplayBlockName>>;

/// SessionReplayMask with the new architecture: the view of a React Native View, with its layout, style and touches.
@interface CountlySessionReplayMaskComponentView : RCTViewComponentView
@end

@implementation CountlySessionReplayMaskComponentView

+ (void)load {
    [RCTComponentViewFactory.currentComponentViewFactory registerComponentViewClass:self];
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
    return concreteComponentDescriptorProvider<CountlySessionReplayMaskDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
    if (self = [super initWithFrame:frame]) {
        [CountlySessionReplay.sharedInstance maskView:self];
    }
    return self;
}

@end

/// SessionReplayBlock with the new architecture: the view of a React Native View, with its layout, style and touches.
@interface CountlySessionReplayBlockComponentView : RCTViewComponentView
@end

@implementation CountlySessionReplayBlockComponentView

+ (void)load {
    [RCTComponentViewFactory.currentComponentViewFactory registerComponentViewClass:self];
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
    return concreteComponentDescriptorProvider<CountlySessionReplayBlockDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
    if (self = [super initWithFrame:frame]) {
        [CountlySessionReplay.sharedInstance blockView:self];
    }
    return self;
}

@end

#endif
#endif
