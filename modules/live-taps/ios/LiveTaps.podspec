Pod::Spec.new do |s|
  s.name           = 'LiveTaps'
  s.version        = '1.0.0'
  s.summary        = 'Keeps taps on the Live Activity until JavaScript can take them.'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Jonah Rothman'
  s.homepage       = 'https://github.com/jonahr4/NightTurn'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'Expo'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
